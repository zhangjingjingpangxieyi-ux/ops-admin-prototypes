/* Offline GM invitation iteration. No requests to production services. */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const groups = { '推送状态':['待推送','推送中','全部成功','部分成功','全部失败'], '取消状态':['取消中','已取消'], '撤回状态':['撤回中','全部撤回成功','部分撤回成功'] };
  const langs = ['中文','英文','繁体','印尼语','菲律宾','越南','泰语','葡萄牙语','韩语','法语','德语','马来语','俄语','西班牙语','土耳其语','意大利语','日语','印度语','波兰语','阿拉伯语','荷兰语'];
  const env = { enabled:true, outcome:'成功', batchRegion:'境内', history:true };
  const initial = ['全部成功','待推送','推送中','部分成功','全部失败','取消中','已取消','撤回中','全部撤回成功','部分撤回成功',''];
  const records = initial.map((state,i) => ({ id:'GM-DEMO-'+(i+1), state, push:groups['推送状态'].includes(state)?state:(state.includes('撤回')?'全部成功':'待推送'), synced:!!state, language:state?'中文':'', total:100, failed:state==='全部失败'?100:20, recallFailed:5, pending:30, auditStatus:['待审核','审核拒绝','已过期'][i%3], stage:state==='待推送'?'待发放':state==='推送中'?'发放中':state==='部分成功'?'部分成功':state==='全部失败'?'发送失败':'已发送', draft:false, emailDone:{} }));
  Object.assign(records[0], {title:'演示：邮件与GM均可撤回'});
  Object.assign(records[3], {title:'演示：邮件与GM均部分失败'});
  Object.assign(records[4], {title:'演示：仅GM推送失败', stage:'已发送'});
  Object.assign(records[9], {title:'演示：邮件已撤回，GM待补处理', stage:'已撤回', gmRepair:'撤回', recallTotal:80});
  records.push({...records[1],id:'GM-DEMO-AUDIT',title:'演示：含 GM 配置，待审核',auditStatus:'待审核',pendingApproval:true});
  Object.assign(records[10], {title:'演示：普通邮件可撤回'});
  records.push({...records[10], id:'GM-DEMO-12', title:'演示：仅邮件发送失败', stage:'发送失败'});
  for(const r of records)r.demoFixture=true;
  const demoDate=days=>Date.now()-days*86400000;
  for(const r of records){r.languageMode='single';r.language='';r.gmPushAt=r.synced&&!['待推送','已取消','取消中'].includes(r.state)?demoDate(5):null;}
  Object.assign(records[3],{languageMode:'multi',language:'英文',content:{中文:{title:'欢迎加入',body:'欢迎参加活动。'},英文:{title:'Welcome',body:'Welcome to the event.'}}});
  Object.assign(records[8],{title:'演示：超过一年，仅可查看GM汇总',gmPushAt:demoDate(400)});
  let activeRecord = records[0], mode = 'create';
  const formState = new WeakMap();
  const style = el(`<style>
    .gm-editor-language{display:flex;align-items:end;gap:2px;flex-wrap:wrap;position:relative;border-bottom:1px solid #f0f0f0;margin-bottom:16px}.gm-editor-language[hidden],.gm-editor-picker[hidden]{display:none!important}.gm-editor-tabs{display:flex;flex-wrap:wrap;gap:2px}.gm-editor-tab{height:40px;padding:0 16px;border:1px solid #f0f0f0;border-radius:2px 2px 0 0;background:#fafafa;color:inherit;font:inherit;cursor:pointer}.gm-editor-tab[aria-selected="true"]{color:#1890ff;background:#fff;border-bottom-color:#fff}.gm-editor-tab:disabled{opacity:.5;cursor:default}.gm-editor-picker{position:absolute;z-index:10;top:100%;left:0;background:#fff;box-shadow:0 3px 12px #0003;display:flex;flex-wrap:wrap;gap:3px;padding:6px;max-width:min(440px,100%)}.gm-editor-picker button{padding:4px 8px;border:0;background:#fff;font:inherit;cursor:pointer}.gm-editor-picker button:hover,.gm-editor-picker button:focus-visible{background:#e6f7ff}.change-type-row .gm-editor-mode{white-space:nowrap}.change-type-row .btn-change-type{margin-left:auto}

    .gm-native{height:32px;border:1px solid #d9d9d9;background:#fff;border-radius:2px;padding:0 10px;color:rgba(0,0,0,.85);font:inherit;min-width:160px}
    .gm-field{display:flex;align-items:flex-start;margin:22px 0;gap:8px}.gm-field>label{width:12.5%;text-align:right;flex:none;line-height:32px}.gm-field .gm-body{flex:1;min-width:0}.gm-field textarea{width:min(650px,95%);border:1px solid #d9d9d9;padding:8px;min-height:90px;font:inherit}.gm-muted{color:#8c8c8c;font-size:12px}.gm-error{color:#f5222d;margin:8px 0}.gm-link{color:#1890ff;border:0;background:none;padding:0;text-align:left;font:inherit;cursor:pointer}.gm-status{line-height:1.65;white-space:normal}.gm-status small{display:block;font-size:12px}.gm-badge{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:7px;background:var(--gm-tone)}
    .gm-filter{display:flex;align-items:center;gap:8px;margin:0 10px 16px 0}.gm-table-wrap{overflow:auto}.gm-table{border-collapse:collapse;width:max-content;min-width:100%;table-layout:fixed}.gm-table th,.gm-table td{border:1px solid #f0f0f0;padding:14px 10px;vertical-align:top;background:#fff;overflow:hidden;text-overflow:ellipsis}.gm-table th{background:#fafafa;font-weight:500}.gm-table td[data-name="内容"]{max-width:240px;white-space:nowrap}.gm-table td[data-name="操作"],.gm-table th[data-name="操作"]{position:sticky;right:0;z-index:2;box-shadow:-4px 0 6px -5px #aaa}.gm-table td[data-name="操作"] button{margin-right:9px;white-space:nowrap}.gm-table td[data-name="GM推送状态"]{max-width:185px}
    .gm-mask{position:fixed;inset:0;background:#0006;z-index:12000;display:flex;align-items:center;justify-content:center;padding:24px}.gm-dialog{background:#fff;border-radius:3px;width:600px;max-width:100%;max-height:85vh;overflow:auto;box-shadow:0 4px 18px #0003}.gm-dialog.wide{width:960px}.gm-dialog header{padding:16px 24px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;font-size:16px}.gm-dialog main{padding:24px}.gm-dialog footer{padding:12px 24px;border-top:1px solid #eee;display:flex;justify-content:flex-end;gap:10px}.gm-dialog button{cursor:pointer}.gm-kv{display:grid;grid-template-columns:140px 1fr;border-top:1px solid #eee;border-left:1px solid #eee}.gm-kv>div{padding:10px;border-bottom:1px solid #eee;border-right:1px solid #eee}.gm-kv>div:nth-child(odd){background:#fafafa}.gm-check{display:flex;align-items:center;gap:8px;margin:16px 0}.gm-plain-btn{background:#fff;border:1px solid #d9d9d9;padding:5px 14px;border-radius:2px}.gm-primary{background:#1890ff;color:#fff;border:1px solid #1890ff;padding:5px 14px;border-radius:2px}.gm-demo{position:fixed;right:14px;top:10px;z-index:900;background:#fff;box-shadow:0 2px 10px #0002;border:1px solid #ddd;font-size:12px;padding:8px;max-width:330px}.gm-demo summary{cursor:pointer;color:#666}.gm-demo label{display:flex;justify-content:space-between;gap:12px;margin-top:10px}.gm-demo p{margin:8px 0;color:#888}.gm-batch{padding:24px;background:#fff}.gm-batch h3{font-size:16px}.gm-batch .gm-table-wrap{max-height:390px;margin:18px 0}.gm-batch table{border-collapse:collapse;min-width:100%}.gm-batch td,.gm-batch th{border:1px solid #eee;padding:9px;text-align:left}.gm-language-box{border:1px solid #eee;padding:12px;margin:8px 0}.gm-language-box input{width:min(650px,95%)}.gm-new{color:#1890ff}.gm-demo[hidden],.gm-field[hidden],.gm-check[hidden]{display:none!important}

    .gm-dialog.gm-confirm{width:416px;border-radius:2px;padding:28px 32px 24px;box-shadow:0 6px 22px #0002;color:rgba(0,0,0,.85)}
    .gm-confirm header{position:relative;display:block;border:0;padding:0 0 5px 38px;font-size:16px;line-height:24px;font-weight:500}
    .gm-confirm-icon{position:absolute;left:0;top:2px;width:21px;height:21px;border:1.5px solid #faad14;border-radius:50%;font:16px/19px Arial;text-align:center;color:#faad14;font-weight:400}
    .gm-confirm main{padding:0 0 0 38px;font-size:14px;line-height:22px}
    .gm-confirm main>p{margin:0 0 12px}.gm-confirm .gm-check{margin:12px 0 8px;align-items:center;gap:8px}.gm-confirm .gm-check input{margin:0;accent-color:#1890ff;width:14px;height:14px;flex:none}
    .gm-confirm .gm-muted{font-size:12px;line-height:20px;color:#8c8c8c}
    .gm-confirm footer{border:0;padding:14px 0 0;gap:8px}.gm-confirm footer button{height:32px;min-width:64px;padding:4px 15px;font-size:14px;border-radius:2px}.gm-confirm footer button:hover{filter:brightness(1.03)}
    @media(max-width:480px){.gm-dialog.gm-confirm{padding:24px}.gm-confirm main,.gm-confirm header{padding-left:32px}}

    .gm-batch-original{padding:20px 20px 42px;min-height:390px}.gm-batch-original h2{font-size:20px;font-weight:400;margin:0 0 12px}.gm-batch-original h3{font-size:16px;font-weight:400;margin:12px 0 8px}.gm-risk{font-size:14px;color:red}.gm-batch-indent{margin-left:24px}.gm-import-rules{font-size:14px;line-height:24px;color:#8c8c8c;padding-left:20px;margin:0 0 18px}.gm-download{margin:0 0 4px 16px}.gm-file-tag{display:inline-block;border:1px solid #d9d9d9;background:#fafafa;max-width:360px;margin-top:3px;padding:0 6px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-batch-title{display:flex;align-items:center;gap:8px}.gm-batch-title input{width:400px;max-width:75%}.gm-batch-result-wrap{overflow:auto;margin-top:16px;border:1px solid #eee}.gm-batch-result{width:max-content;min-width:100%;table-layout:fixed}.gm-batch-result th{background:#fafafa;min-width:180px;font-weight:400}.gm-batch-result td{min-width:180px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gm-batch-result td.gm-batch-empty{text-align:center;height:160px;color:#bfbfbf;font-size:20px}.gm-batch-empty div{font-size:14px}.gm-batch button:disabled{background:#f5f5f5;border:1px solid #d9d9d9;color:#bfbfbf;cursor:not-allowed}
  </style>`);
  document.head.append(style);
  function modal(title, html, buttons=[], wide=false, confirmation=false) {
    $$('.gm-mask').forEach(x=>x.remove());
    const root=el(`<div class="gm-mask"><section class="gm-dialog ${wide?'wide':''} ${confirmation?'gm-confirm':''}" role="dialog" aria-label="${escape(title)}"><header><span>${escape(title)}</span><button class="gm-link" aria-label="关闭">×</button></header><main>${html}</main><footer></footer></section></div>`);
    if(confirmation){$('header',root).innerHTML='<span class="gm-confirm-icon" aria-hidden="true">!</span><span>提示</span>';root.querySelector('section').setAttribute('aria-label','提示');}
    const close=()=>root.remove(); const closeButton=$('header button',root);if(closeButton)closeButton.onclick=close; root.onclick=e=>{if(e.target===root)close();};
    for(const b of buttons){const btn=el(`<button type="button" class="${b.primary?'gm-primary':'gm-plain-btn'}">${escape(b.text)}</button>`);btn.onclick=()=>b.run(root,close);$('footer',root).append(btn);}
    document.body.append(root); return root;
  }
  function tone(s){return s.includes('失败')?'#ff4d4f':s.includes('部分')?'#fa8c16':s.includes('成功')?'#52c41a':s.endsWith('中')?'#1890ff':'#999';}
  function statusHTML(r){if(!r.synced)return '';const text=r.state;return `<button type="button" data-gm-action="gm-overview" class="gm-link gm-status" style="--gm-tone:${tone(text)}"><span class="gm-badge"></span><span style="color:var(--gm-tone)">${escape(text)}</span></button>`;}
  let baseRows=[]; let headers=[];
  const listSnap=el(`<div>${snapshots.list.html}</div>`);
  const ht=$('thead tr',listSnap);
  headers=[...ht.children].map(x=>x.textContent.trim());
  baseRows=$$('tr[data-row-key]',listSnap).map(tr=>[...tr.cells].map(c=>c.innerHTML));
  const widths=[45,160,210,240,110,130,180,140,180,145,155,155,155,160,115,210,180,185,185,185,220];
  function setupList(view){
    if(view.dataset.gmList)return;view.dataset.gmList='1';
    const audit=view.dataset.view==='audit';
    if(audit){view.innerHTML=snapshots.list.html;$$('.ant-tabs-tab',view).forEach((tab,i)=>tab.classList.toggle('ant-tabs-tab-active',i===1));$$('[role="tab"]',view).forEach((tab,i)=>tab.setAttribute('aria-selected',String(i===1)));}
    const shell=$('.ant-table',view);if(!shell)return;
    const filter=el(`<div class="gm-filter"><select class="gm-native" data-status-channel aria-label="状态类型"><option value="mail">邮件状态</option><option value="gm">GM状态</option></select><select class="gm-native" data-status-value aria-label="状态值"></select></div>`);
    if(audit){$('[data-status-channel]',filter).replaceWith(el('<span style="min-width:80px;text-align:right">审核状态：</span>'));$('[data-status-value]',filter).setAttribute('aria-label','审核状态');}
    const originalStatus=$('label[for="status"]',view)?.closest('.ant-form-item');
    const mailOptions=selectOptions.status || ['不限','待审核','待发放','发送中','已发送','部分成功','发送失败','已取消','已撤回','已过期'];
    view.gmMailStatusOptions=mailOptions;
    if(originalStatus)originalStatus.replaceWith(filter);else $('.filterbox-wrap',view)?.prepend(filter);
    view.gmRefreshStatusOptions=()=>{const gm=$('[data-status-channel]',filter)?.value==='gm';$('[data-status-value]',filter).innerHTML='<option value="">不限</option>'+(gm?Object.entries(groups).map(([g,states])=>`<optgroup label="${g}">${states.map(s=>`<option>${s}</option>`).join('')}</optgroup>`).join(''):(audit?['待审核','审核通过','审核拒绝','已过期']:mailOptions.filter(s=>s!=='不限')).map(s=>`<option>${escape(s)}</option>`).join(''));};
    if(!audit)$('[data-status-channel]',filter).onchange=()=>{view.gmRefreshStatusOptions();renderRows(view);};
    $('[data-status-value]',filter).onchange=()=>renderRows(view);
    view.gmRefreshStatusOptions();
    const wrap=el('<div class="gm-table-wrap"><table class="gm-table"><colgroup></colgroup><thead><tr></tr></thead><tbody></tbody></table></div>');
    headers.forEach((h,i)=>{if(audit&&i===6)return;if(audit&&i===5)h='审核状态';$('colgroup',wrap).append(el(`<col style="width:${widths[i]||160}px">`));$('thead tr',wrap).append(el(`<th data-name="${escape(h)}">${escape(h)}</th>`));});
    shell.replaceChildren(wrap);renderRows(view);
  }
  function renderRows(view){const tbody=$('.gm-table tbody',view);if(!tbody)return;const select=$('[data-status-value]',view);const selected=select?.value||'';const channel=$('[data-status-channel]',view)?.value||'mail';const visibleRecords=records.filter(r=>env.history||!r.demoFixture||!r.synced||r.auditStatus==='待审核'&&r.pendingApproval);const gmVisible=env.enabled||visibleRecords.some(r=>r.synced&&!r.pendingApproval);if(!gmVisible&&channel==='gm'){$('[data-status-channel]',view).value='mail';view.gmRefreshStatusOptions();return renderRows(view);}const audit=view.dataset.view==='audit';tbody.innerHTML='';
    visibleRecords.forEach(r=>{const i=records.indexOf(r);if(selected && (channel==='gm'?(r.state!==selected && r.push!==selected):((audit?(r.auditStatus||'待审核'):r.stage)!==selected)))return;const tr=el(`<tr data-row-key="${r.id}" data-gm-index="${i}"></tr>`);const cells=baseRows[i%baseRows.length];headers.forEach((h,j)=>{if(audit&&j===6)return;if(audit&&j===5)h='审核状态';const td=el(`<td data-name="${escape(h)}">${cells[j]||''}</td>`);if(j===1)td.textContent=i<baseRows.length?($('div',td)?.textContent||td.textContent):'GM联动示例 '+(i+1);if(r.title&&j===1)td.textContent=r.title;if(r.body&&j===3)td.textContent=r.body;if(j===5)td.textContent=audit?(r.auditStatus||'待审核'):r.stage;if(j===8)td.textContent=r.stage==='待发放'?'0/0/0':r.stage==='部分成功'?'100/80/0':r.stage==='发送失败'?'100/0/0':'100/100/0';if(j===6)td.innerHTML=statusHTML(r);if(!audit&&['总发送/成功人数/撤回人数','已读/领取人数'].includes(h.replace(/\s+/g,''))){const count=td.textContent.trim();td.replaceChildren(el(`<button type="button" class="gm-link" data-gm-action="mail-overview" aria-label="${escape(h)}：${escape(count)}，查看发送概况">${escape(count||'—')}</button>`));}if(h==='收件人'){td.textContent=r.synced?'指定角色（100个）':'所有角色';td.title='勾选GM同步时，GM复用此角色名单';}if(h==='操作'){const actions=audit?['详情',...(r.auditStatus==='审核通过'?[]:['编辑']),...(r.auditStatus==='待审核'?['审批']:[])]:['详情','编辑','复制',...['取消发放','撤回','重试'].filter(a=>{const t=operationTargets(r,a);return t.mail||t.gmOnly;})];td.innerHTML=actions.map(x=>`<button class="gm-link" data-gm-action="${x}">${x}</button>`).join('');}tr.append(td);});tbody.append(tr);});
    if(!tbody.children.length)tbody.innerHTML=`<tr><td colspan="${headers.length-(audit?1:0)}" style="text-align:center;color:#999">暂无匹配记录</td></tr>`;
    if(audit)return;
    $$('.gm-table tr',view).forEach(tr=>{if(tr.children[6])tr.children[6].hidden=!gmVisible;});const f=$('.gm-filter',view);if(f){const dimension=$('[data-status-channel]',f);const gmOption=$('option[value="gm"]',dimension);if(gmOption){gmOption.hidden=!gmVisible;gmOption.disabled=!gmVisible;}dimension.hidden=!gmVisible;}
  }
  function formRow(name,body){return el(`<div class="gm-field"><label>${name}：</label><div class="gm-body">${body}</div></div>`);}
  function prepareForm(view){
    if(formState.has(view))return;
    const state={synced:false,language:'',languages:['中文'],multi:false,record:null};formState.set(view,state);
    let cb=$('#syncGmInvite',view);
    if(!cb){const send=[...$$('.ant-form-item',view)].find(x=>x.textContent.includes('邮件发送方式'));if(!send)return;const row=formRow('同步其他渠道','<label class="ant-checkbox-wrapper"><span class="ant-checkbox"><input type="checkbox" id="syncGmInvite" class="ant-checkbox-input"><span class="ant-checkbox-inner"></span></span><span>AI客服 - GM邀请</span></label><span style="margin-left:20px">（复用邮件标题、内容、目标用户及推送时间）</span>');send.before(row);cb=$('#syncGmInvite',view);}
    const syncRow=cb.closest('.ant-form-item')||cb.closest('.gm-field');syncRow.dataset.gmSyncRow='1';
    const languageRow=formRow('兜底语种','<select class="gm-native" data-gm-default aria-label="兜底语种"><option value="">请选择默认语种</option></select>');languageRow.hidden=true;syncRow.after(languageRow);languageRow.dataset.gmLanguageRow='1';
    const idGroup=$('#addresseeType',view);const roleRow=formRow('指定角色ID','<textarea data-gm-roles placeholder="请输入角色ID，多个用英文逗号分隔" aria-label="指定角色ID"></textarea>');idGroup?.closest('.ant-form-item')?.after(roleRow);roleRow.hidden=true;
    setupLanguageEditor(view,state);
    const error=el('<div class="gm-error" role="alert" data-gm-form-error></div>');languageRow.after(error);
    view.addEventListener('change',e=>{if(e.target===cb)state.synced=cb.checked;updateForm(view);});
    $('[data-gm-default]',view).onchange=e=>state.language=e.target.value;
    refreshLanguages(view);updateForm(view);
  }
  const blankContent=()=>({title:'',body:''});
  const readEditor=(st)=>({title:st.title.value,body:st.body.innerText,html:st.body.innerHTML});
  function keepEditor(st){st.drafts.set(st.activeLanguage,readEditor(st));}
  function showEditor(st,lang){
    st.activeLanguage=lang;
    const data=st.drafts.get(lang)||blankContent();
    st.title.value=data.title;
    if(data.html!==undefined)st.body.innerHTML=data.html;else st.body.textContent=data.body;
    syncEditorChrome(st);
  }
  function syncEditorChrome(st){
    const filled=Boolean(st.body.textContent.trim());
    const placeholder=st.body.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
    if(placeholder)placeholder.hidden=filled;
    const count=st.body.closest('.editor-container')?.querySelector('.editor-counter');
    if(count)count.textContent=st.body.innerText.length;
  }
  function setupLanguageEditor(view,st){
    const row=$('.change-type-row',view), page=row.parentElement;
    const capturedTabs=$(':scope > .ant-tabs',page);
    st.multi=Boolean(capturedTabs); st.activeLanguage='中文'; st.drafts=new Map();
    if(capturedTabs){
      const panes=$$('.ant-tabs-tabpane',capturedTabs);
      st.languages=panes.map((_,i)=>['中文','英文'][i]||langs[i]);
      panes.forEach((pane,i)=>{const title=$('input.editor-title',pane),body=$('.public-DraftEditor-content',pane);st.drafts.set(st.languages[i],{title:title.value,body:body.innerText,html:body.innerHTML});});
      while(panes[0].firstChild)page.insertBefore(panes[0].firstChild,capturedTabs);
      capturedTabs.remove();
    }
    st.title=$('input#emailTopic,input.editor-title',page);st.title.id='emailTopic';
    st.body=$('.public-DraftEditor-content',page);
    if(!st.multi)keepEditor(st);
    const mainTitle=st.title.closest('.ant-row.ant-form-item');
    const tabBar=el('<div class="gm-editor-language" data-gm-multi-fields><div class="gm-editor-tabs" role="tablist" aria-label="邮件语种"></div><button type="button" data-gm-add-language class="gm-editor-tab" aria-expanded="false">＋添加语种</button><div class="gm-editor-picker" hidden></div></div>');
    mainTitle.before(tabBar);st.tabBar=tabBar;
    const editId='gm-language-panel-'+view.dataset.view;
    const editorPanel=el(`<div id="${editId}"></div>`);
    mainTitle.before(editorPanel);while(editorPanel.nextElementSibling!==row)editorPanel.append(editorPanel.nextElementSibling);
    st.editorPanel=editorPanel;
    const toggle=$('.btn-change-type',row);
    const button=el('<button type="button" class="gm-link gm-editor-mode" data-gm-mode><span aria-hidden="true">⇆</span> <span data-gm-mode-text></span></button>');
    toggle.replaceChildren(button);
    button.onclick=()=>{
      keepEditor(st);st.multi=!st.multi;
      if(st.multi&&st.languages.length===1){st.languages.push('英文');if(!st.drafts.has('英文'))st.drafts.set('英文',blankContent());}
      if(!st.multi)st.language='';
      showEditor(st,'中文');renderEditorTabs(view);updateForm(view);
    };
    const add=$('[data-gm-add-language]',tabBar),picker=$('.gm-editor-picker',tabBar);
    add.onclick=()=>{picker.hidden=!picker.hidden;add.setAttribute('aria-expanded',String(!picker.hidden));if(!picker.hidden)$('button:not([disabled])',picker)?.focus();};
    tabBar.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!picker.hidden){picker.hidden=true;add.setAttribute('aria-expanded','false');add.focus();}
      const index=st.languages.indexOf(e.target.dataset.gmEditorLanguage);
      if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();const last=st.languages.length-1;
      const next=e.key==='Home'?0:e.key==='End'?last:(index+(e.key==='ArrowRight'?1:last))%st.languages.length;
      const tab=$$('[data-gm-editor-language]',tabBar)[next];tab.click();$$('[data-gm-editor-language]',tabBar)[next].focus();
    });
    for(const field of [st.title,st.body])field.addEventListener('input',()=>{keepEditor(st);syncEditorChrome(st);refreshLanguages(view);});
    showEditor(st,'中文');renderEditorTabs(view);
  }
  function renderEditorTabs(view){
    const st=formState.get(view),bar=st.tabBar, tabs=$('.gm-editor-tabs',bar), picker=$('.gm-editor-picker',bar);
    bar.hidden=!st.multi;picker.hidden=true;$('[data-gm-add-language]',bar).setAttribute('aria-expanded','false');
    tabs.replaceChildren();picker.replaceChildren();
    for(const [i,lang] of st.languages.entries()){
      const active=lang===st.activeLanguage, id=`gm-language-tab-${view.dataset.view}-${i}`;
      const tab=el(`<button id="${id}" type="button" class="gm-editor-tab" role="tab" tabindex="${active?0:-1}" aria-selected="${active}" aria-controls="${st.editorPanel.id}" data-gm-editor-language="${escape(lang)}">${escape(lang)}</button>`);
      tab.onclick=()=>{keepEditor(st);showEditor(st,lang);renderEditorTabs(view);$$('[data-gm-editor-language]',bar)[i].focus({preventScroll:true});};tabs.append(tab);
      if(active)st.editorPanel.setAttribute('aria-labelledby',id);
    }
    if(st.multi)st.editorPanel.setAttribute('role','tabpanel');else{st.editorPanel.removeAttribute('role');st.editorPanel.removeAttribute('aria-labelledby');}
    for(const lang of langs.filter(l=>!st.languages.includes(l))){const option=el(`<button type="button">${escape(lang)}</button>`);option.onclick=()=>{keepEditor(st);st.languages.push(lang);st.drafts.set(lang,blankContent());showEditor(st,lang);renderEditorTabs(view);refreshLanguages(view);$('[aria-selected="true"]',tabs)?.focus();};picker.append(option);}
    $('[data-gm-add-language]',bar).disabled=!picker.children.length;
    $('[data-gm-mode-text]',view).textContent=st.multi?'切换为单语言':'切换为多语言';
    refreshLanguages(view);
  }
  function refreshLanguages(view){
    const st=formState.get(view),select=$('[data-gm-default]',view);
    const complete=st.multi?st.languages.filter(lang=>{const d=st.drafts.get(lang);return d?.title.trim()&&d.body.trim();}):[];
    select.innerHTML='<option value="">请选择兜底语种</option>'+complete.map(l=>`<option>${escape(l)}</option>`).join('');
    if(!complete.includes(st.language))st.language='';select.value=st.language;
  }
  function updateForm(view){const st=formState.get(view);if(!st)return;const cb=$('#syncGmInvite',view);const radio=$('#addresseeType input:checked',view);const allowed=radio?.value==='2';if(!env.enabled||!allowed){cb.checked=false;st.synced=false;st.language='';}
    cb.disabled=!allowed||!env.enabled;const wrapper=cb.closest('.ant-checkbox-wrapper');wrapper?.classList.toggle('ant-checkbox-wrapper-disabled',cb.disabled);cb.closest('.ant-checkbox')?.classList.toggle('ant-checkbox-disabled',cb.disabled);cb.closest('.ant-checkbox')?.classList.toggle('ant-checkbox-checked',cb.checked);
    $('[data-gm-sync-row]',view).hidden=!env.enabled;if(!cb.checked||!st.multi)st.language='';$('[data-gm-language-row]',view).hidden=!env.enabled||!cb.checked||!st.multi;$('[data-gm-roles]',view).closest('.gm-field').hidden=!allowed;$('[data-gm-default]',view).value=st.language;
  }
  function setForm(record,action){
    mode=action;show('copy');const view=activeViewNode();prepareForm(view);const st=formState.get(view);
    st.record=record;st.multi=record.languageMode==='multi';st.synced=env.enabled&&record.synced;
    st.drafts=new Map(Object.entries(record.content||{中文:{title:record.title||'',body:record.body||''}}));
    st.languages=st.multi?[...new Set(['中文','英文',...st.drafts.keys()])]:['中文'];
    st.language=st.synced&&st.multi?record.language:'';showEditor(st,'中文');renderEditorTabs(view);
    $$('#addresseeType input',view).forEach(r=>{r.checked=r.value==='2';r.closest('label').classList.toggle('ant-radio-button-wrapper-checked',r.checked);});
    $('#syncGmInvite',view).checked=st.synced;$('[data-gm-roles]',view).value='10001,10002';updateForm(view);
  }
  function saveForm(view){
    const st=formState.get(view),error=$('[data-gm-form-error]',view),cb=$('#syncGmInvite',view),errors=[];
    keepEditor(st);refreshLanguages(view);
    const content=Object.fromEntries((st.multi?st.languages:['中文']).map(lang=>{const {title,body}=st.drafts.get(lang)||blankContent();return [lang,{title,body}];}));
    if(cb.checked){
      if(!env.enabled)errors.push('当前项目不支持GM邀请，请修改配置后重新提交。');
      if(!$('[data-gm-roles]',view).value.trim())errors.push('请输入指定角色ID。');
      if(st.multi&&!st.language)errors.push('请选择兜底语种。');
      if(!st.multi&&(!content.中文.title.trim()||!content.中文.body.trim()))errors.push('请填写邮件标题和正文。');
    }
    error.textContent=errors.join(' ');if(errors.length)return;
    const r=mode==='编辑'&&st.record?st.record:{...records[0],id:'GM-LOCAL-'+Date.now(),emailDone:{}};Object.assign(r,{synced:cb.checked,languageMode:st.multi?'multi':'single',language:cb.checked&&st.multi?st.language:'',gmPushAt:null,state:cb.checked?'待推送':'',push:'待推送',stage:'待发放',auditStatus:'待审核',demoFixture:false,pendingApproval:true,gmRepair:null,cancelRemainderFailed:false,content,title:content[st.language||'中文']?.title||content.中文.title,body:content[st.language||'中文']?.body||content.中文.body});if(!records.includes(r))records.unshift(r);activeRecord=r;modal('提交成功','配置已保存并进入邮件审批。GM同步将在审批生效后使用AI客服主动邀请，不转人工。',[{text:'查看审批列表',primary:true,run:(root,close)=>{close();show('audit');}}]);refreshLists();}
  function refreshLists(){for(const v of $$('.email-view')){if(v.dataset.gmList)renderRows(v);if(formState.has(v))updateForm(v);}}
  function detail(r){
    oldDetail(null);
    const host=$('.snapshot-real-dialog-host');
    if(!host)return;
    const gm=$$('.ant-descriptions-item-label',host).find(x=>x.textContent.trim()==='同步其他渠道');
    if(gm?.nextElementSibling)gm.nextElementSibling.textContent=r.synced?'AI客服-GM邀请':'';
    if(gm&&!r.synced)gm.closest('tr').remove();
    if(gm&&r.synced&&r.languageMode==='multi'){gm.closest('tr').after(el(`<tr class="ant-descriptions-row"><th class="ant-descriptions-item-label">兜底语种</th><td class="ant-descriptions-item-content" colspan="3">${escape(r.language)}</td></tr>`));}
    if(r.title){const title=$$('.ant-descriptions-item-label',host).find(x=>x.textContent.trim()==='标题');if(title?.nextElementSibling)title.nextElementSibling.textContent=r.title;}
    if(r.body){const body=$$('.ant-descriptions-item-label',host).find(x=>x.textContent.trim()==='内容');if(body?.nextElementSibling)body.nextElementSibling.textContent=r.body;}
  }
  function operationTargets(r, action) {
    if(r.pendingApproval)return {mail:false,gm:false,gmOnly:false};
    const mail = action==='重试' ? ['部分成功','发送失败'].includes(r.stage)
      : action==='撤回' ? ['发放中','已发送','部分成功'].includes(r.stage) : r.stage==='待发放';
    const gm = r.synced && (action==='重试' ? ['部分成功','全部失败'].includes(r.state) && !r.gmRepair
      : action==='撤回' ? ['待推送','推送中','全部成功','部分成功'].includes(r.state) || r.gmRepair==='撤回'
      : r.state==='待推送');
    return {mail,gm,gmOnly:gm&&!mail&&(action==='重试'?r.stage==='已发送':r.gmRepair===action)};
  }
  function operation(r,action){if(action==='审批'){if(r.auditStatus!=='待审核')return;if(r.synced&&!env.enabled){modal('审批失败','当前项目不支持GM邀请，请修改配置后重新提交审批。',[{text:'编辑配置',primary:true,run:(x,c)=>{c();setForm(r,'编辑');}}]);return;}r.pendingApproval=false;r.demoFixture=false;r.auditStatus='审核通过';r.stage='待发放';r.state=r.synced?'待推送':'';r.push=r.state;modal('审批通过','按邮件实时或定时时间触发邮件及GM；后续关闭项目开关不阻断本记录。',[{text:'确定',run:(x,c)=>c()}]);refreshLists();return;}
    const t=operationTargets(r,action);
    if(!t.mail&&!t.gmOnly)return;
    const retry=action==='重试', recall=action==='撤回';
    const phrase=retry?'重试GM推送':recall?'撤回GM消息':'取消GM推送';
    const onlyMail=retry?'仅重试邮件发送失败的角色，不处理 GM 推送。':'本次不处理 GM 推送。';
    const both=retry?'勾选后，GM 仅重试已确认失败且仍可重试的角色。':recall?'在 AI 客服侧撤回已推送的 GM 消息，并取消尚未推送的部分。':'仅取消尚未开始的 GM 推送。';
    const onlyGm=retry?'邮件已发送成功。本次仅重试失败的 GM 推送，是否继续？':recall?'邮件已撤回。本次仅补处理上次未成功的 GM 撤回或取消发放，是否继续？':'邮件已取消发放。本次仅补处理上次取消失败的 GM 推送，是否继续？';
    const onlyGmNote=retry?'不会重发邮件；不向已成功、已撤回、已取消或结果未确认的角色重复推送。':recall?'不会再次撤回邮件，也不会重复处理已成功的 GM 目标。':'不会再次取消邮件。';
    const prompt=!r.synced?`本次共${action}【1】封邮件，请您再次进行确认是否${action}？`:t.gmOnly?onlyGm:`本次将${action} <strong>1</strong> 封邮件，是否继续？`;
    const checkbox=t.mail&&t.gm?`<label class="gm-check"><input type="checkbox" data-gm-link-operation checked>同时${phrase}</label>`:'';
    modal(action,`<p>${prompt}</p>${checkbox}${r.synced?`<p class="gm-muted">${t.gmOnly?onlyGmNote:t.gm?both:onlyMail}</p>`:''}`,[
      {text:'取消',run:(x,c)=>c()},
      {text:'确定',primary:true,run:(root,close)=>{
        const current=operationTargets(r,action);
        const doMail=t.mail&&current.mail;
        const doGm=current.gm&&(t.gmOnly?current.gmOnly:doMail&&$('[data-gm-link-operation]',root)?.checked);
        const outcome=env.outcome, previous=r.state;
        let gmFeedback=r.synced?'本次未处理':'未同步';
        if(doMail)r.stage=retry?'已发送':recall?'已撤回':'已取消';
        if(doGm){
          if(retry){
            if(outcome==='成功')r.failed=0;
            else if(outcome==='部分失败')r.failed=Math.max(1,Math.ceil(r.failed/2));
            r.state=r.push=r.failed===0?'全部成功':r.failed===r.total?'全部失败':'部分成功';
            gmFeedback=r.state;
          }else{
            const pendingOnly=r.push==='待推送';
            if(outcome==='成功'){
              r.state=recall&&!pendingOnly?'全部撤回成功':'已取消';
              r.cancelRemainderFailed=false; r.gmRepair=null;
            }else{
              r.gmRepair=action;
              if(recall&&!pendingOnly&&outcome==='部分失败'){
                r.recallTotal ??= previous==='部分成功'?r.total-r.failed:previous==='推送中'?r.total-r.pending:r.total;
                r.recallFailed=previous==='部分撤回成功'?Math.max(1,Math.ceil(r.recallFailed/2)):Math.min(5,r.recallTotal);
                r.cancelRemainderFailed=r.push==='推送中'||Boolean(r.cancelRemainderFailed);
                r.state='部分撤回成功';
              }
            }
            gmFeedback=outcome==='成功'||r.state!==previous?r.state:`${action}未完成；保留原状态：${previous}`;
          }
        }
        close();refreshLists();
        if(!r.synced){if(doMail)showToast(action+'成功');return;}
        modal(action+'结果',`<p>邮件：${doMail?action+'成功':'本次未操作'}</p><p>GM：${escape(gmFeedback)}</p>${doGm&&r.gmRepair?'<p class="gm-muted">可从原操作入口补处理未成功的 GM 目标。</p>':''}`,[{text:'确定',primary:true,run:(x,c)=>c()}]);
      }}
    ],false,true);
  }
  const common=['区服ID','渠道类型','渠道/渠道组','收件人类型','指定角色ID','指定组织ID','附件物品','是否必读邮件','邮件类型'];
  function batchHeaders(region){return [...common,...(env.enabled?['同步AI客服-GM邀请',...(region==='境外'?['兜底语种']:[])]:[]),'邮件发送方式','定时发送时间','接收截止时间','保留天数','申请原因',...(region==='境外'?['创角时间','角色等级','累充金额（单位：美元）',...langs.flatMap(l=>[l+'邮件标题',l+'邮件内容'])]:['邮件标题','邮件内容'])];}
  function col(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
  function setupBatch(view){
    if(view.dataset.gmBatch)return;view.dataset.gmBatch='1';
    view.innerHTML=`<div class="gm-batch gm-batch-original">
      <section data-batch-step="upload">
        <h2>批量导入邮件 <span class="gm-risk">“携带附件物品”或“投放全服”的邮件视为高风险邮件，非白名单用户不可自发自审</span></h2>
        <div class="gm-batch-indent"><h3>第一步：准备文件</h3>
          <ol class="gm-import-rules"><li><b>导入规则：</b>采用全部导入模式，如果某条邮件字段不符合规则，则全部邮件都不会导入！请仔细检查每一行数据。</li><li><b>填写规范：</b>粘贴数据时，请使用 Ctrl+Shift+V（仅粘贴文本），避免覆盖单元格格式导致校验失败。</li><li><b>文件要求：</b>仅支持 .xlsx 或 .xls 格式，文件大小不超过 2MB。</li><li>批量邮件暂不支持文本检测过滤</li></ol>
          <button type="button" class="gm-link gm-download" data-download-template>♧ 下载导入模板</button>
          <h3 style="margin-top:30px">第二步：填写模板并上传</h3>
          <input type="file" accept=".xlsx,.xls" data-batch-upload hidden>
          <button type="button" class="gm-plain-btn" data-add-file>↥ 添加文件</button>
          <div data-batch-file></div><div data-batch-upload-error class="gm-error" role="alert"></div>
          <button type="button" class="gm-primary" data-batch-next disabled style="margin-top:24px">下一步</button>
        </div>
      </section>
      <section data-batch-step="validate" hidden>
        <h2>检测导入页面</h2><h3>第三步：基本信息</h3>
        <label class="gm-batch-title"><span style="color:#f5222d">*</span> 总标题： <input class="gm-native" data-batch-title placeholder="请输入" maxlength="200" aria-label="总标题"></label>
        <h3 style="margin-top:26px">第四步：导入通用邮件校验</h3>
        <button class="gm-primary" data-batch-submit disabled>提交审核</button><button class="gm-plain-btn" data-batch-back style="margin-left:8px">上一步</button>
        <div data-batch-error class="gm-error" role="alert"></div><div data-batch-preview style="margin:8px 0"></div>
        <div class="gm-batch-result-wrap"><table class="gm-batch-result"><thead></thead><tbody></tbody></table></div>
      </section>
    </div>`;
    const upload=$('[data-batch-upload]',view),next=$('[data-batch-next]',view),submit=$('[data-batch-submit]',view);
    $('[data-add-file]',view).onclick=()=>upload.click();
    $('[data-download-template]',view).onclick=()=>downloadTemplate(view);
    upload.onchange=()=>{const file=upload.files[0];view.gmBatchFile=file||null;view.gmValidatedBatch=null;submit.disabled=true;const error=$('[data-batch-upload-error]',view);error.textContent='';if(!file){$('[data-batch-file]',view).innerHTML='';$('[data-add-file]',view).hidden=false;next.disabled=true;return;}if(file.size>2*1024*1024||! /\.xlsx?$/i.test(file.name)){error.textContent='仅支持xlsx/xls，且文件大小不能超过2MB。';next.disabled=true;return;}$('[data-add-file]',view).hidden=true;$('[data-batch-file]',view).innerHTML=`<span class="gm-file-tag">${escape(file.name)} <button class="gm-link" data-remove-file aria-label="移除文件">×</button></span>`;$('[data-remove-file]',view).onclick=()=>{upload.value='';upload.dispatchEvent(new Event('change'));};next.disabled=false;};
    next.onclick=async()=>{if(!view.gmBatchFile)return;$('[data-batch-step="upload"]',view).hidden=true;$('[data-batch-step="validate"]',view).hidden=false;view.gmBatchRows=[];await readBatch(view,view.gmBatchFile);renderBatchPreview(view);submit.disabled=!view.gmValidatedBatch||!$('[data-batch-title]',view).value.trim();};
    $('[data-batch-back]',view).onclick=()=>{$('[data-batch-step="upload"]',view).hidden=false;$('[data-batch-step="validate"]',view).hidden=true;};
    $('[data-batch-title]',view).oninput=()=>submit.disabled=!view.gmValidatedBatch||!$('[data-batch-title]',view).value.trim();
    submit.onclick=()=>{if(!view.gmValidatedBatch||view.gmValidatedBatch.enabled!==env.enabled||view.gmValidatedBatch.region!==env.batchRegion){$('[data-batch-error]',view).textContent='项目开关已变化，请重新上传校验。';submit.disabled=true;return;}if(! $ ('[data-batch-title]',view).value.trim())return;const title=$('[data-batch-title]',view).value.trim();records.unshift(...view.gmValidatedBatch.records.map(r=>({...r,batchTitle:title})));view.gmValidatedBatch=null;submit.disabled=true;refreshLists();modal('提交审核成功','本批邮件已进入审批；未触发邮件或GM推送。',[{text:'查看审批列表',primary:true,run:(x,c)=>{c();show('audit');}}]);};
  }
  function renderBatchPreview(view){const h=batchHeaders(env.batchRegion);const rows=view.gmBatchRows||[];$('thead',$('.gm-batch-result',view)).innerHTML='<tr><th>行号</th>'+h.map(x=>`<th>${escape(x)}</th>`).join('')+'</tr>';$('tbody',$('.gm-batch-result',view)).innerHTML=rows.length?rows.map(row=>`<tr><td>${row.number}</td>${h.map((x,i)=>`<td>${escape(row.vals[i]||'')}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${h.length+1}" class="gm-batch-empty">▱<div>暂无数据</div></td></tr>`;}
  function previewTemplate(view){if(view.dataset.gmBatch){view.gmValidatedBatch=null;view.gmBatchRows=[];$('[data-batch-submit]',view).disabled=true;renderBatchPreview(view);}}
  function col(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
  async function downloadTemplate(view){const key=env.batchRegion+'-'+Number(env.enabled);const bytes=Uint8Array.from(atob(gmTemplateFiles[key]),c=>c.charCodeAt(0));const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const a=el('<a></a>');a.href=URL.createObjectURL(blob);a.download=`通用邮件_${env.batchRegion}版本_批量模板${env.enabled?'_GM同步版':''}.xlsx`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  async function readBatch(view,file){view.gmValidatedBatch=null;const error=$('[data-batch-error]',view);const button=$('[data-batch-submit]',view);button.disabled=true;error.textContent='';$('[data-batch-preview]',view).innerHTML='';if(!file)return;try{if(/\.xls$/i.test(file.name))throw Error('原型本地校验暂只支持xlsx，请另存为xlsx后上传；正式系统沿用xls/xlsx支持。');const zip=await JSZip.loadAsync(await file.arrayBuffer());const parse=t=>new DOMParser().parseFromString(t,'application/xml');const sharedFile=zip.file('xl/sharedStrings.xml');const shared=sharedFile?[...parse(await sharedFile.async('text')).getElementsByTagNameNS('*','si')].map(x=>x.textContent):[];const sheetFile=zip.file('xl/worksheets/sheet1.xml');if(!sheetFile)throw Error('缺少工作表');const sheet=parse(await sheetFile.async('text'));const rows=[...sheet.getElementsByTagNameNS('*','row')].map(r=>{const vals=[];for(const c of r.getElementsByTagNameNS('*','c')){const letters=c.getAttribute('r').replace(/\d/g,'');let index=0;for(const ch of letters)index=index*26+ch.charCodeAt(0)-64;const v=c.getElementsByTagNameNS('*','v')[0]?.textContent||'';vals[index-1]=c.getAttribute('t')==='s'?shared[Number(v)]:c.getAttribute('t')==='inlineStr'?c.getElementsByTagNameNS('*','is')[0]?.textContent||'':v;}return {number:Number(r.getAttribute('r')),vals};});const region=env.batchRegion;const h=batchHeaders(region);if(!rows.length||h.some((x,i)=>rows[0].vals[i]?.replace(/^\*\s*/,'')!==x)||rows[0].vals.length!==h.length)throw Error('模板结构与当前项目开关不匹配，请重新下载当前模板。');const data=rows.filter(r=>r.number>=3&&r.vals.some(v=>String(v||'').trim()));view.gmBatchRows=data;if(!data.length)throw Error('未发现数据行，请从第3行填写。');const errors=[];for(const row of data){const get=n=>String(row.vals[h.indexOf(n)]||'').trim();const sync=env.enabled?get('同步AI客服-GM邀请'):'';const fallback=env.enabled?get('兜底语种'):'';const fail=msg=>errors.push(`第${row.number}行：${msg}`);if(!['','0','1'].includes(sync))fail('GM同步值应为空、0或1');if(sync==='1'){if(get('收件人类型')!=='2')fail('GM仅支持指定角色');if(!get('指定角色ID'))fail('角色ID不能为空');if(region==='境外'&&(!fallback||!langs.includes(fallback)))fail('兜底语种必须填写有效名称');const title=get(region==='境内'?'邮件标题':fallback+'邮件标题');const body=get(region==='境内'?'邮件内容':fallback+'邮件内容');if(!title||!body)fail(region==='境内'?'邮件标题或正文未配置':'兜底语种对应标题或内容未配置');}else if(fallback)fail('不同步GM时兜底语种应留空');if(!['1','2'].includes(get('邮件发送方式')))fail('邮件发送方式应为1或2');if(get('邮件发送方式')==='2'&&!get('定时发送时间'))fail('定时发送时间不能为空');}
      if(errors.length)throw Error('整批阻止，未创建记录。\n'+errors.join('\n'));view.gmValidatedBatch={enabled:env.enabled,region,records:data.map((row,i)=>{const get=n=>String(row.vals[h.indexOf(n)]||'').trim();const synced=env.enabled&&get('同步AI客服-GM邀请')==='1';return {...records[0],id:'GM-BATCH-'+Date.now()+'-'+i,synced,languageMode:region==='境外'?'multi':'single',language:synced&&region==='境外'?get('兜底语种'):'',gmPushAt:null,content:region==='境外'?Object.fromEntries(langs.filter(l=>get(l+'邮件标题')||get(l+'邮件内容')).map(l=>[l,{title:get(l+'邮件标题'),body:get(l+'邮件内容')}])):{中文:{title:get('邮件标题'),body:get('邮件内容')}},state:synced?'待推送':'',push:'待推送',stage:'待发放',auditStatus:'待审核',demoFixture:false,pendingApproval:true,gmRepair:null,cancelRemainderFailed:false,title:get('邮件标题')||get('中文邮件标题'),body:get('邮件内容')||get('中文邮件内容'),emailDone:{}};})};$('[data-batch-preview]',view).textContent=`共${data.length}条邮件，校验通过。`;button.disabled=false;}catch(e){error.style.whiteSpace='pre-line';error.textContent=e.message;}}
  function gmOverview(view,r){
    if(!view)return;
    $('[data-mail-tab="gm"]',view)?.remove(); $('[data-mail-panel="gm"]',view)?.remove();
    const grid=$('.mail-info-grid',view);
    $$('[data-gm-overview-config]',view).forEach(n=>n.remove());
    if(!r.synced||!grid){activateMailOverviewTab(view,'info');return;}
    function config(label,value){grid.append(el(`<div class="mail-info-label" data-gm-overview-config>${label}</div>`),el(`<div class="mail-info-value" data-gm-overview-config>${escape(value)}</div>`));}
    config('同步其他渠道','AI客服-GM邀请');if(r.languageMode==='multi')config('兜底语种',r.language);
    const tabs=$('.mail-overview-tabs',view);
    tabs.append(el('<button class="mail-overview-tab" id="gm-mail-tab" type="button" role="tab" aria-selected="false" aria-controls="gm-mail-panel" data-mail-tab="gm">GM推送详情</button>'));
    const panel=el('<section id="gm-mail-panel" class="mail-overview-panel" role="tabpanel" aria-labelledby="gm-mail-tab" data-mail-panel="gm" hidden></section>');
    tabs.parentElement.append(panel);panel.gmLoad=()=>renderGmDetail(panel,r);
    activateMailOverviewTab(view,'info');
  }
  const baseActivate=activateMailOverviewTab;
  activateMailOverviewTab=function(view,name){baseActivate(view,name);if(name==='gm')$('[data-mail-panel="gm"]',view)?.gmLoad?.();};
  function renderGmDetail(panel,r){
    const end=new Date(), cutoff=new Date(end);cutoff.setDate(1);cutoff.setFullYear(end.getFullYear()-1);const last=new Date(cutoff.getFullYear(),cutoff.getMonth()+1,0).getDate();cutoff.setDate(Math.min(end.getDate(),last));
    const known=Boolean(r.gmPushAt), sent=known?(r.push==='全部成功'?r.total:r.push==='部分成功'?r.total-r.failed:r.push==='全部失败'?0:r.push==='推送中'?r.total-r.pending:null):null;
    const failed=known?(r.push==='部分成功'?r.failed:r.push==='全部失败'?r.total:r.push==='全部成功'?0:null):null;
    const recalled=r.state==='全部撤回成功'?sent:r.state==='部分撤回成功'?(Number.isFinite(r.recallTotal)&&Number.isFinite(r.recallFailed)?Math.max(0,r.recallTotal-r.recallFailed):null):null;
    const val=x=>x??'—', multi=r.languageMode==='multi';
    panel.innerHTML=`<div data-gm-summary style="display:flex;flex-wrap:wrap;gap:8px 24px;margin:14px 0;color:#444"><span>GM推送状态：<strong>${escape(r.state)}</strong></span><span>目标角色数：${val(r.total)}</span><span>推送成功：${val(sent)}</span><span>推送失败：${val(failed)}</span><span>撤回成功：${val(recalled)}</span>${r.state==='部分撤回成功'?`<span>撤回失败：${val(r.recallFailed)}${Number.isFinite(r.recallTotal)?` / ${r.recallTotal}`:''}</span>`:''}${r.cancelRemainderFailed?'<span>剩余取消失败</span>':''}</div><div class="gm-muted" style="margin:0 0 14px">仅支持查询近一年的 GM 推送明细</div>`;
    const empty=msg=>panel.append(el(`<p class="gm-muted" style="padding:24px;text-align:center">${msg}</p>`));
    if(known&&r.gmPushAt<cutoff.getTime()){empty('角色明细已超过一年查询范围，仍可查看上方汇总。');return;}
    if(!known){empty(r.state==='待推送'?'尚未推送，暂无角色明细。':'暂无角色级推送回执。');return;}
    const date=x=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'medium'}).format(x);
    const rows=Array.from({length:r.total},(_,i)=>{const status=i<(sent??0)?'成功':i<(sent??0)+(failed??0)?'失败':'未确认';const isRecall=i<(recalled??0);return {id:String(100001+i),server:'S'+(i%4+1),status,push:status==='未确认'?null:r.gmPushAt+i*1000,reason:status==='失败'?'模拟：GM 推送未成功':'—',recall:isRecall?r.gmPushAt+3600000+i*1000:null,recallResult:isRecall?'成功':status==='成功'&&r.state==='部分撤回成功'&&recalled!=null&&i<recalled+r.recallFailed?'失败':'—'};});
    const table=el(`<div style="overflow:auto"><table class="mail-overview-table mail-recipient-table" style="min-width:750px"><thead><tr><th>角色ID <button type="button" class="gm-link" aria-label="搜索角色ID" aria-expanded="false" data-gm-find>⌕</button><input hidden aria-label="角色ID" placeholder="输入角色ID" style="max-width:110px"></th><th>区服</th><th><button type="button" class="gm-link" data-gm-sort="push">推送时间 ↕</button></th><th>推送状态 <select aria-label="筛选推送状态"><option value="">全部</option><option>成功</option><option>失败</option><option>未确认</option></select></th>${multi?'<th>实际语种</th>':''}<th>失败原因</th><th>撤回结果</th><th><button type="button" class="gm-link" data-gm-sort="recall">撤回时间 ↕</button></th></tr></thead><tbody></tbody></table></div>`);
    const pager=el('<div class="mail-recipient-pagination"><span data-gm-count></span><button type="button" class="mail-page-button" aria-label="上一页">‹</button><span data-gm-page></span><button type="button" class="mail-page-button" aria-label="下一页">›</button><select class="mail-page-size" aria-label="每页条数"><option value="10">10 条/页</option><option value="20">20 条/页</option><option value="50">50 条/页</option></select></div>');
    panel.append(table,pager);
    const search=$('input',table), state=$('select',table), size=$('select',pager), [prev,next]=$$('button',pager);let page=1, sort='push',dir=-1;
    function refresh(reset=false){if(reset)page=1;const result=rows.filter(x=>x.id.includes(search.value.trim())&&(!state.value||x.status===state.value)).sort((a,b)=>a[sort]==null?(b[sort]==null?0:1):b[sort]==null?-1:dir*(a[sort]-b[sort]));const lastPage=Math.max(1,Math.ceil(result.length/Number(size.value)));page=Math.min(page,lastPage);$('[data-gm-count]',pager).textContent=`共 ${result.length} 条`; $('[data-gm-page]',pager).textContent=`${page} / ${lastPage}`;prev.disabled=page===1;next.disabled=page===lastPage;
      $('tbody',table).innerHTML=result.slice((page-1)*Number(size.value),page*Number(size.value)).map(x=>`<tr><td>${x.id}</td><td>${x.server}</td><td>${x.push?date(x.push):'—'}</td><td class="${x.status==='失败'?'mail-status-fail':x.status==='成功'?'mail-status-success':''}">${x.status}</td>${multi?`<td>${x.push?escape(r.language):'—'}</td>`:''}<td>${x.reason}</td><td>${x.recallResult}</td><td>${x.recall?date(x.recall):'—'}</td></tr>`).join('')||`<tr><td colspan="${multi?8:7}">暂无匹配角色</td></tr>`;
    }
    $('[data-gm-find]',table).onclick=e=>{search.hidden=!search.hidden;e.currentTarget.setAttribute('aria-expanded',String(!search.hidden));if(!search.hidden)search.focus();else{search.value='';refresh(true);}}; search.oninput=state.onchange=size.onchange=()=>refresh(true);
    $$('[data-gm-sort]',table).forEach(button=>button.onclick=()=>{const key=button.dataset.gmSort;dir=sort===key?-dir:-1;sort=key;$$('[data-gm-sort]',table).forEach(b=>b.closest('th').setAttribute('aria-sort',b===button?(dir===1?'ascending':'descending'):'none'));refresh(true);}); prev.onclick=()=>{page--;refresh();};next.onclick=()=>{page++;refresh();};refresh();
  }
  function enhance(){const view=activeViewNode();if(!view)return;if(['list','audit'].includes(view.dataset.view))setupList(view);if(['create','copy'].includes(view.dataset.view)){prepareForm(view);if(view.dataset.view==='create')mode='create';}if(view.dataset.view==='batch')setupBatch(view);if(view.dataset.view==='detail')gmOverview(view,activeRecord);}
  // Existing capture routes must not consume iteration controls before this handler.
  const oldFind=findRoute;findRoute=function(target){if(target.closest('[data-gm-action],.gm-mask,.gm-demo,.gm-batch,.gm-editor-language,.gm-editor-mode'))return '';if(target.closest('.email-view')&&['提交','重置'].includes(textOf(target.closest('button'))))return '';return oldFind(target);};
  const oldClearTemplate=clearMailTemplateConfiguration;
  clearMailTemplateConfiguration=function(view){oldClearTemplate(view);const st=formState.get(view);if(st){st.drafts.clear();st.language='';showEditor(st,'中文');renderEditorTabs(view);updateForm(view);}};
  const oldInit=initActiveView;initActiveView=function(){oldInit();enhance();};
  const oldDetail=openDetailModal;openDetailModal=function(action){if(action?.closest('[data-gm-index]')){detail(records[Number(action.closest('[data-gm-index]').dataset.gmIndex)]);return;}oldDetail(action);};
  document.addEventListener('click',e=>{const view=activeViewNode();const syncWrapper=e.target.closest('.ant-checkbox-wrapper');const syncInput=syncWrapper?.querySelector('#syncGmInvite');if(syncInput&&e.target!==syncInput){e.preventDefault();e.stopImmediatePropagation();if(!syncInput.disabled){syncInput.checked=!syncInput.checked;syncInput.dispatchEvent(new Event('change',{bubbles:true}));}return;}const action=e.target.closest('[data-gm-action]');if(action){e.preventDefault();e.stopImmediatePropagation();const row=action.closest('[data-gm-index]');const r=records[Number(row.dataset.gmIndex)];activeRecord=r;const a=action.dataset.gmAction;if(a==='详情')detail(r);else if(a==='gm-overview'||a==='mail-overview'){show('detail');const heading=$('.mail-overview-title-line .mail-identity-title',activeViewNode());if(heading)heading.textContent=$('[data-name="标题"]',row)?.textContent.trim()||heading.textContent;const status=$('.mail-overview-status',activeViewNode());if(status)status.textContent=r.stage;const meta=$('.mail-overview-meta',activeViewNode())?.firstElementChild;if(meta){const label=meta.firstElementChild;if(label)meta.replaceChildren(label,document.createTextNode(r.id));}if(a==='gm-overview')activateMailOverviewTab(activeViewNode(),'gm');}else if(a==='编辑'||a==='复制')setForm(r,a);else operation(r,a);return;}
    if(view&&formState.has(view)){const button=e.target.closest('button');const txt=textOf(button);if(txt==='提交'){e.preventDefault();e.stopImmediatePropagation();saveForm(view);}if(txt==='重置'){e.preventDefault();e.stopImmediatePropagation();const st=formState.get(view);st.language='';st.synced=false;$('#syncGmInvite',view).checked=false;updateForm(view);}}
  },true);
  document.addEventListener('change',()=>{const v=activeViewNode();if(v&&formState.has(v))updateForm(v);});
  document.addEventListener('click',e=>{if(e.target.closest('#addresseeType'))queueMicrotask(()=>updateForm(activeViewNode()));});
  const demo=el(`<details class="gm-demo"><summary>原型演示设置</summary><p>仅本地模拟，不调用真实接口。</p><label>当前项目模板<select data-demo-region><option>境内</option><option>境外</option></select></label><label>项目GM能力<select data-demo-enabled><option value="1">开启</option><option value="0">关闭</option></select></label><label>项目历史 GM 示例<select data-demo-history><option value="1">有历史</option><option value="0">无历史</option></select></label><label>GM操作返回结果<select data-demo-outcome><option>成功</option><option>部分失败</option><option>失败</option></select></label><p>存量已审批任务继续执行；待审核直接审批校验项目开关。</p></details>`);document.body.append(demo);
  $('[data-demo-enabled]',demo).onchange=e=>{env.enabled=e.target.value==='1';refreshLists();for(const v of $$('.email-view[data-view="batch"]'))if(v.dataset.gmBatch){previewTemplate(v);v.gmValidatedBatch=null;$('[data-batch-submit]',v).disabled=true;$('[data-batch-preview]',v).textContent='项目开关已变化，请使用当前模板重新上传校验。';}};$('[data-demo-outcome]',demo).onchange=e=>env.outcome=e.target.value;
  $('[data-demo-history]',demo).onchange=e=>{env.history=e.target.value==='1';refreshLists();};
  $('[data-demo-region]',demo).onchange=e=>{env.batchRegion=e.target.value;for(const v of $$('.email-view[data-view="batch"]'))if(v.dataset.gmBatch)previewTemplate(v);};
  enhance();
})();
