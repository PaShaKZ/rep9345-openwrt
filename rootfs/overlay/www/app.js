'use strict';
var T=sessionStorage.getItem('t')||'',C={},PAGE='',timer=null,lastTr=null,SEQ=0;
function $(s){return document.querySelector(s)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
function toast(m){var t=$('#toast');t.textContent=m;t.className='on';clearTimeout(t._h);t._h=setTimeout(function(){t.className=''},3500)}
function api(a,body,raw){
  var o={method:body===undefined?'GET':'POST',headers:{'Authorization':'Bearer '+T}};
  if(body!==undefined){if(raw){o.headers['Content-Type']='application/octet-stream';o.body=body}else{o.headers['Content-Type']='application/json';o.body=JSON.stringify(body)}}
  return fetch('/cgi-bin/api?a='+a,o).then(function(r){
    if(r.status==401&&a!='login'){showLogin();throw new Error('auth')}
    var ct=r.headers.get('Content-Type')||'';
    if(ct.indexOf('json')<0)return r.blob();
    return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j})})}
function showLogin(){$('#app').classList.add('hide');$('#login').classList.remove('hide');$('#lp').focus()}
$('#lf').onsubmit=function(e){e.preventDefault();$('#lerr').textContent='';
  api('login',{password:$('#lp').value}).then(function(j){T=j.token;sessionStorage.setItem('t',T);$('#lp').value='';start()}).catch(function(e){$('#lerr').textContent=e.message})};
$('#logout').onclick=function(e){e.preventDefault();api('logout',{}).catch(function(){});T='';sessionStorage.removeItem('t');showLogin()};

var MODES={ap:['Точка доступа (AP)','Кабель от роутера → Wi-Fi. Все порты и Wi-Fi в одном мосту.'],
 repeater:['Репитер','Подключение к основной сети по Wi-Fi и её раздача (мост relayd), одна подсеть.'],
 client:['Клиент (мост)','Wi-Fi-клиент без своей точки доступа: даёт Wi-Fi устройству с Ethernet.'],
 wds:['WDS-мост','Прозрачный мост 4-addr. Нужна поддержка WDS на основном роутере.']};
var NAV=[['status','Состояние'],['mode','Режим работы'],['wifi','Беспроводная сеть'],['scan','Подключение к сети'],['net','Сеть'],['sys','Система'],['tools','Обслуживание']];

function opt(v,l){return [v,l]}
var CH=[['auto','Авто']];for(var i=1;i<=11;i++)CH.push([''+i,i+' ('+(2407+5*i)+' МГц)']);
var TXP=[];for(var d=20;d>=1;d--)TXP.push([''+d,d+' дБм ('+Math.round(Math.pow(10,d/10))+' мВт)']);
var ENC=[['psk2','WPA2-PSK (рекомендуется)'],['psk-mixed','WPA/WPA2-PSK'],['none','Без пароля']];
var ZONES=[['Asia/Almaty','<+05>-5','Алматы, Астана (UTC+5)'],['Asia/Aqtobe','<+05>-5','Актобе (UTC+5)'],['Europe/Moscow','MSK-3','Москва (UTC+3)'],['Asia/Yekaterinburg','<+05>-5','Екатеринбург (UTC+5)'],['Asia/Omsk','<+06>-6','Омск (UTC+6)'],['Asia/Novosibirsk','<+07>-7','Новосибирск (UTC+7)'],['Asia/Tashkent','<+05>-5','Ташкент (UTC+5)'],['Asia/Bishkek','<+06>-6','Бишкек (UTC+6)'],['Europe/Kiev','EET-2EEST,M3.5.0/3,M10.5.0/4','Киев (UTC+2)'],['UTC','UTC0','UTC']];

/* field: [key,label,type,arg,showIf] types: t text, p password, n number, s select, c checkbox, a textarea, r range */
function field(f){var k=f[0],v=C[k]==null?'':C[k],h='<label class="row" data-k="'+k+'"'+(f[4]?' data-if="'+f[4]+'"':'')+'><span>'+f[1]+'</span>';
  if(f[2]=='s'){h+='<select name="'+k+'">'+f[3].map(function(o){return'<option value="'+esc(o[0])+'"'+(o[0]==v?' selected':'')+'>'+esc(o[1])+'</option>'}).join('')+'</select>'}
  else if(f[2]=='c'){h+='<span><input type="checkbox" name="'+k+'"'+(v=='1'?' checked':'')+'> '+(f[3]||'')+'</span>'}
  else if(f[2]=='a'){h+='<textarea name="'+k+'" placeholder="'+esc(f[3]||'')+'">'+esc(v.split(' ').join('\n'))+'</textarea>'}
  else{h+='<input name="'+k+'" type="'+(f[2]=='p'?'password':f[2]=='n'?'number':'text')+'" value="'+esc(v)+'" placeholder="'+esc(f[3]||'')+'"'+(f[2]=='p'?' autocomplete="new-password"':'')+'>'}
  return h+'</label>'}
function form(id,title,fields,applyKind,extra){return '<div class="card" id="'+id+'"><h3>'+title+'</h3>'+fields.map(field).join('')+(extra||'')+
  '<div class="btns"><button class="btn" data-save="'+id+'" data-apply="'+(applyKind||'')+'">Сохранить и применить</button></div></div>'}
function collect(root){var o={};root.querySelectorAll('[name]').forEach(function(e){var row=e.closest('.row');if(row&&row.classList.contains('hide'))return;
  o[e.name]=e.type=='checkbox'?(e.checked?'1':'0'):e.tagName=='TEXTAREA'?e.value.trim().split(/\s+/).filter(Boolean).join(' '):e.value.trim()});return o}
function cond(root){root.querySelectorAll('[data-if]').forEach(function(r){var c=r.getAttribute('data-if').split('='),el=root.querySelector('[name='+c[0]+']')||{},val=el.type=='checkbox'?(el.checked?'1':'0'):(el.value||C[c[0]]);
  r.classList.toggle('hide',c[1].split('|').indexOf(val)<0)})}
function bindForms(){var m=$('#main');cond(m);m.querySelectorAll('select,input[type=checkbox]').forEach(function(e){e.addEventListener('change',function(){cond(m)})});
  m.querySelectorAll('[data-save]').forEach(function(b){b.onclick=function(){save($('#'+b.getAttribute('data-save')),b.getAttribute('data-apply'))}})}
function validate(o){
  var ip=/^(\d{1,3}\.){3}\d{1,3}$/;
  for(var k in o){var v=o[k];
    if(/(_ip|_mask)$/.test(k)&&v&&!ip.test(v))return'Неверный IP: '+k;
    if((k=='key'||k=='sta_key')&&v&&(v.length<8||v.length>63))return'Пароль Wi-Fi: 8–63 символа';
    if(k=='ssid'&&!v)return'Укажите SSID'}
  if(o.enc&&o.enc!='none'&&o.key==='')return'Укажите пароль Wi-Fi или выберите «Без пароля»';
  return''}
function save(root,apply,extraObj){var o=collect(root);if(extraObj)for(var k in extraObj)o[k]=extraObj[k];var e=validate(o);if(e){toast(e);return Promise.reject()}
  if(apply)o.apply=apply;
  return api('set',o).then(function(){for(var k in o)C[k]=o[k];
    toast(apply=='wifi'?'Сохранено. Применяю Wi-Fi…':(apply=='net'||apply=='all'?'Сохранено. Применяю настройки сети (10–30 с)…':'Сохранено'));
    if(apply=='wifi'||apply=='net'||apply=='all')setTimeout(function(){if(PAGE=='status')go('status')},apply=='wifi'?8000:15000)}).catch(function(e){if(e&&e.message)toast('Ошибка: '+e.message)})}

function fmtB(b){b=+b||0;var u=['Б','КБ','МБ','ГБ'],i=0;while(b>=1024&&i<3){b/=1024;i++}return b.toFixed(i?1:0)+' '+u[i]}
function fmtUp(s){s=Math.floor(+s);var d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return(d?d+' д ':'')+h+' ч '+m+' мин'}
function sigBar(s){s=+s;if(!s)return'—';var p=Math.max(0,Math.min(100,(s+95)*2));return'<span class="sig"><i style="width:'+p+'%"></i></span>'+s+' дБм'}
function kv(rows){return'<div class="kv">'+rows.map(function(r){return'<div>'+r[0]+'</div><div>'+(r[1]===''||r[1]==null?'—':r[1])+'</div>'}).join('')+'</div>'}

var P={};
P.status=function(){var me=SEQ;return api('status').then(function(s){if(me!=SEQ)return;
  var mem={};(s.mem||'').split(' ').forEach(function(x){var p=x.split('=');if(p[1])mem[p[0].replace(':','')]=+p[1]});
  var avail=mem.MemAvailable||(mem.MemFree+mem.Buffers+mem.Cached);
  var tr=s.traffic||{},now=Date.now(),rates={};
  if(lastTr){var dt=(now-lastTr.t)/1000;for(var k in tr){if(lastTr.d[k]){var a=tr[k].split(' '),b=lastTr.d[k].split(' ');rates[k]=[(a[0]-b[0])/dt,(a[1]-b[1])/dt]}}}
  lastTr={t:now,d:tr};
  var h='<div class="grid"><div class="card"><h3>Система</h3>'+kv([['Модель',esc(s.model)],['Имя',esc(s.hostname)],['Прошивка',esc(s.fw)],['Ядро',esc(s.kernel)],['Время работы',fmtUp(s.uptime)],['Нагрузка',esc(s.load)],
    ['Память',fmtB(avail*1024)+' свободно из '+fmtB(mem.MemTotal*1024)],['Время',esc(s.date)]])+'</div>';
  h+='<div class="card"><h3>Сеть</h3>'+kv([['Режим',esc((MODES[s.mode]||[s.mode])[0])],['IP LAN',esc(s.lan_ip)],['MAC',esc(s.mac)],
    [s.wan_if=='wwan'?'IP (uplink)':'IP WAN',esc(s.wan_ip)+(s.wan_if&&s.wan_up!='true'?' (не подключено)':'')],['Шлюз',esc(s.wan_gw)],['DNS',esc(s.wan_dns)]])+'</div>';
  h+='<div class="card"><h3>Точка доступа</h3>'+kv([['SSID',esc(s.ap_ssid)],['Канал',esc(s.ap_chan)],['Мощность',esc(s.ap_txp)],['Клиентов',(s.clients||[]).length]])+'</div>';
  if(s.sta_if)h+='<div class="card"><h3>Подключение к основной сети</h3>'+kv([['SSID',esc(s.sta_ssid)],['BSSID',esc(s.sta_bssid)],['Сигнал',sigBar(s.sta_signal)],['Шум',s.sta_noise?esc(s.sta_noise)+' дБм':''],['Скорость',esc(s.sta_rate)],['Канал',esc(s.sta_chan)]])+'</div>';
  var nm={eth0:'Порт eth0',eth1:'Порт eth1',ap:'Wi-Fi AP',sta:'Wi-Fi uplink',lan:'LAN (мост)',wan:'WAN'};
  h+='<div class="card"><h3>Трафик</h3><table><tr><th>Интерфейс</th><th>Принято</th><th>Передано</th><th>Скорость ↓/↑</th></tr>'+Object.keys(tr).map(function(k){var a=tr[k].split(' '),r=rates[k];
    return'<tr><td>'+(nm[k]||k)+'</td><td>'+fmtB(a[0])+'</td><td>'+fmtB(a[1])+'</td><td>'+(r?fmtB(r[0])+'/с / '+fmtB(r[1])+'/с':'…')+'</td></tr>'}).join('')+'</table></div></div>';
  h+='<div class="card"><h3>Клиенты Wi-Fi</h3><table><tr><th>MAC</th><th>IP</th><th>Имя</th><th>Сигнал</th><th>RX</th><th>TX</th></tr>'+((s.clients||[]).map(function(c){
    return'<tr><td>'+esc(c.mac)+'</td><td>'+esc(c.ip)+'</td><td>'+esc(c.name)+'</td><td>'+sigBar(c.signal)+'</td><td>'+esc(c.rx)+'</td><td>'+esc(c.tx)+'</td></tr>'}).join('')||'<tr><td colspan=6>Нет клиентов</td></tr>')+'</table></div>';
  h+='<div class="card"><h3>Аренды DHCP</h3><table><tr><th>Имя</th><th>IP</th><th>MAC</th><th>Истекает</th></tr>'+((s.leases||[]).map(function(l){
    return'<tr><td>'+esc(l.name)+'</td><td>'+esc(l.ip)+'</td><td>'+esc(l.mac)+'</td><td>'+new Date(l.expires*1000).toLocaleString()+'</td></tr>'}).join('')||'<tr><td colspan=4>Нет</td></tr>')+'</table></div>';
  $('#main').innerHTML=h;timer=setTimeout(function(){if(PAGE=='status'&&me==SEQ)P.status()},10000)})};

var UPL=[['sta_ssid','SSID основной сети','t','нажмите «Поиск сетей»'],['sta_bssid','BSSID (необязательно)','t','00:11:22:33:44:55'],['sta_enc','Шифрование','s',ENC],['sta_key','Пароль основной сети','p','','sta_enc=psk2|psk-mixed']];
var WANF=[['wan_proto','Тип подключения WAN','s',[['dhcp','DHCP (автоматически)'],['static','Статический IP'],['pppoe','PPPoE']]],['wan_ip','IP-адрес','t','','wan_proto=static'],['wan_mask','Маска','t','255.255.255.0','wan_proto=static'],
  ['wan_gw','Шлюз','t','','wan_proto=static'],['ppp_user','Логин PPPoE','t','','wan_proto=pppoe'],['ppp_pass','Пароль PPPoE','p','','wan_proto=pppoe'],['wan_dns','DNS (через пробел, необязательно)','t','8.8.8.8 1.1.1.1'],['wan_mtu','MTU (необязательно)','n','1500']];
P.mode=function(){
  var h='<div class="card"><h3>Режим работы</h3><div class="modes">'+Object.keys(MODES).map(function(m){return'<div class="mode'+(C.mode==m?' on':'')+'" data-m="'+m+'"><b>'+MODES[m][0]+'</b><small>'+MODES[m][1]+'</small></div>'}).join('')+'</div><input type="hidden" name="mode" value="'+esc(C.mode)+'"></div>';
  h+='<div id="mf"></div>';$('#main').innerHTML=h;
  function draw(){var m=$('[name=mode]').value,f='';
    if(m=='router')f+=form('mw','Подключение к интернету (WAN)',[['wan_port','Порт WAN','s',[['eth0','eth0 (PHY)'],['eth1','eth1 (switch)']]]].concat(WANF));
    if(m=='wisp')f+=form('mw','Внешняя сеть (WAN по Wi-Fi)',UPL.concat(WANF.filter(function(x){return x[0]!='ppp_user'&&x[0]!='ppp_pass'}).map(function(x){return x[0]=='wan_proto'?[x[0],x[1],'s',[['dhcp','DHCP'],['static','Статический IP']]]:x})),'',scanBtn());
    if(m=='repeater'||m=='client'||m=='wds')f+=form('mw','Основная сеть',UPL,'',scanBtn());
    var lan=[['lan_ip','IP-адрес устройства','t'],['lan_mask','Маска','t']];
    if(m=='ap'||m=='wds')lan=[['lan_proto','Получение адреса','s',[['static','Статический'],['dhcp','DHCP от основного роутера']]],['lan_ip','IP-адрес','t','','lan_proto=static'],['lan_mask','Маска','t','','lan_proto=static'],['lan_gw','Шлюз','t','','lan_proto=static'],['lan_dns','DNS','t','','lan_proto=static']];
    f+=form('ml','LAN / адрес управления',lan,'',(m=='repeater'||m=='client')?'<div class="note">Адрес управления должен быть в другой подсети, чем основная сеть (например 192.168.1.10). Клиенты получают IP от основного роутера.</div>':'');
    if(m!='client')f+=form('ma','Своя точка доступа',[['ssid','SSID','t'],['enc','Шифрование','s',ENC],['key','Пароль','p','8–63 символа','enc=psk2|psk-mixed']]);
    f+='<div class="card"><div class="btns"><button class="btn" id="mapply">Применить режим</button></div><p class="hint">Устройство перенастроит сеть (до 30 с). Затем откройте http://'+esc(C.lan_ip||'192.168.1.10')+'/ (в режимах AP/WDS с DHCP — смотрите адрес в роутере).</p></div>';
    $('#mf').innerHTML=f;$('#mf').querySelectorAll('[data-save]').forEach(function(b){b.parentNode.remove()});bindForms();bindScan();
    $('#mapply').onclick=function(){var o={};['#mw','#ml','#ma'].forEach(function(s){var r=$(s);if(r){var c=collect(r);for(var k in c)o[k]=c[k]}});
      o.mode=m;if(m=='wisp'&&o.wan_proto=='pppoe')o.wan_proto='dhcp';
      if((m=='repeater'||m=='wisp'||m=='client'||m=='wds')&&!o.sta_ssid){toast('Выберите основную сеть');return}
      save($('#mf'),'all',o)}}
  document.querySelectorAll('.mode').forEach(function(d){d.onclick=function(){document.querySelectorAll('.mode').forEach(function(x){x.classList.remove('on')});d.classList.add('on');$('[name=mode]').value=d.getAttribute('data-m');draw()}});
  draw();return Promise.resolve()};

function scanBtn(){return'<div class="btns"><button class="btn gray" type="button" data-scan>Поиск сетей</button></div><div data-scanres></div>'}
function bindScan(){document.querySelectorAll('[data-scan]').forEach(function(b){b.onclick=function(){var box=b.parentNode.nextElementSibling;box.innerHTML='<p>Сканирование…</p>';
  api('scan').then(function(j){var l=(j.list||[]).sort(function(a,b){return(+b.signal||-200)-(+a.signal||-200)});
    box.innerHTML='<table><tr><th>SSID</th><th>BSSID</th><th>Канал</th><th>Сигнал</th><th>Защита</th><th></th></tr>'+(l.map(function(n,i){return'<tr><td>'+(esc(n.ssid)||'<i>скрытая</i>')+'</td><td>'+esc(n.bssid)+'</td><td>'+esc(n.channel)+'</td><td>'+sigBar(n.signal)+'</td><td>'+esc(n.enc)+'</td><td><button class="btn" type="button" data-pick="'+i+'">Выбрать</button></td></tr>'}).join('')||'<tr><td colspan=6>Ничего не найдено</td></tr>')+'</table>';
    box.querySelectorAll('[data-pick]').forEach(function(p){p.onclick=function(){var n=l[+p.getAttribute('data-pick')],r=b.closest('.card');
      r.querySelector('[name=sta_ssid]').value=n.ssid;r.querySelector('[name=sta_bssid]').value='';
      r.querySelector('[name=sta_enc]').value=/none|open/i.test(n.enc)?'none':/WPA2/.test(n.enc)&&!/WPA1|mixed/i.test(n.enc)?'psk2':'psk-mixed';cond(r);
      var k=r.querySelector('[name=sta_key]');if(k)k.focus();toast('Выбрано: '+n.ssid+'. Введите пароль.')}})}).catch(function(e){box.innerHTML='<p class="err">'+esc(e.message)+'</p>'})}})}

P.wifi=function(){var h=form('wa','Точка доступа',[['ap_on','Включить точку доступа','c'],['ssid','SSID','t'],['hidden','Скрыть SSID','c'],['enc','Шифрование','s',ENC],['key','Пароль','p','8–63 символа','enc=psk2|psk-mixed'],
    ['maxassoc','Макс. клиентов (0 — без ограничений)','n'],['isolate','Изоляция клиентов','c'],['wmm','WMM (QoS)','c']],'wifi');
  h+=form('wr','Радио',[['channel','Канал','s',CH],['htmode','Ширина канала','s',[['HT20','20 МГц'],['HT40','40 МГц']]],
    ['txpower','Мощность передатчика','s',TXP],['distance','Дистанция / ACK, м (0 — авто)','n','0']],'wifi','<div class="note">Канал по умолчанию — 1 (без ACS). «Авто» ищет канал ~9 с и ест память. В режимах с подключением к основной сети канал задаёт основная сеть.</div>');
  h+=form('wm','MAC-фильтр',[['macfilter','Режим фильтра','s',[['disable','Выключен'],['allow','Разрешить только из списка'],['deny','Запретить из списка']]],['maclist','Список MAC (по одному в строке)','a','AA:BB:CC:DD:EE:FF','macfilter=allow|deny']],'wifi');
  $('#main').innerHTML=h;bindForms();return Promise.resolve()};

P.scan=function(){var m=C.mode,h='';
  h+='<div class="card"><h3>Подключение к основной сети</h3>'+UPL.map(field).join('')+
   '<label class="row"><span>Режим после подключения</span><select id="smode">'+['repeater','client','wds'].map(function(x){return'<option value="'+x+'"'+(m==x?' selected':'')+'>'+MODES[x][0]+'</option>'}).join('')+'</select></label>'+
   scanBtn()+'<div class="btns"><button class="btn" id="sconn">Подключиться</button></div><p class="hint">Текущий режим: '+esc((MODES[m]||[m])[0])+'</p></div>';
  $('#main').innerHTML=h;bindForms();bindScan();
  $('#sconn').onclick=function(){var r=$('#main .card'),o=collect(r);if(!o.sta_ssid){toast('Выберите сеть');return}o.mode=$('#smode').value;save(r,'all',o)};
  return Promise.resolve()};

P.net=function(){var m=C.mode,h='';
  var lan=[['lan_ip','IP-адрес','t'],['lan_mask','Маска','t']];
  if(m=='ap'||m=='wds')lan=[['lan_proto','Получение адреса','s',[['static','Статический'],['dhcp','DHCP-клиент']]],['lan_ip','IP-адрес','t','','lan_proto=static'],['lan_mask','Маска','t','','lan_proto=static'],['lan_gw','Шлюз','t','','lan_proto=static'],['lan_dns','DNS (через пробел)','t','','lan_proto=static']];
  h+=form('nl','LAN',lan,'net');
  if(m=='router'||m=='wisp')h+=form('nw','WAN',m=='router'?[['wan_port','Порт WAN','s',[['eth0','eth0'],['eth1','eth1']]]].concat(WANF):WANF.filter(function(x){return!/^ppp/.test(x[0])}),'net');
  if(m=='ap'||m=='router'||m=='wisp')h+=form('nd','DHCP-сервер',[['dhcp_on','Включить DHCP-сервер','c'],['dhcp_start','Начальный адрес (последний октет)','n','','dhcp_on=1'],['dhcp_limit','Количество адресов','n','','dhcp_on=1'],['dhcp_lease','Время аренды','s',[['1h','1 час'],['12h','12 часов'],['24h','24 часа'],['7d','7 дней']],'dhcp_on=1']],'net');
  else h+='<div class="card"><h3>DHCP-сервер</h3><p>В режиме «'+esc(MODES[m][0])+'» адреса раздаёт основной роутер, свой DHCP выключен.</p></div>';
  h+='<div class="card"><h3>Аренды DHCP</h3><div id="leases">…</div></div>';
  $('#main').innerHTML=h;bindForms();
  var me=SEQ;return api('status').then(function(s){if(me!=SEQ)return;$('#leases').innerHTML='<table><tr><th>Имя</th><th>IP</th><th>MAC</th></tr>'+((s.leases||[]).map(function(l){return'<tr><td>'+esc(l.name)+'</td><td>'+esc(l.ip)+'</td><td>'+esc(l.mac)+'</td></tr>'}).join('')||'<tr><td colspan=3>Нет</td></tr>')+'</table>'})};

P.sys=function(){var h='';
  var z=ZONES.map(function(x){return[x[0],x[2]]});
  h+=form('sn','Устройство',[['hostname','Имя устройства','t'],['led_on','Индикатор (LED)','c','включён']],'sys');
  h+=form('st','Время',[['zonename','Часовой пояс','s',z],['ntp_on','Синхронизация NTP','c'],['ntp_servers','NTP-серверы (через пробел)','t','pool.ntp.org']],'sys','<div class="row"><span>Сейчас на устройстве</span><span id="now">…</span></div><div class="btns"><button class="btn gray" type="button" id="bsync">Взять время из браузера</button></div>');
  h+=form('sw','Пинг-сторож (watchdog)',[['wd_on','Включить','c'],['wd_host','Адрес для проверки','t','8.8.8.8','wd_on=1'],['wd_interval','Интервал, мин','n','5','wd_on=1'],['wd_fails','Неудач подряд до действия','n','3','wd_on=1'],['wd_action','Действие','s',[['reboot','Перезагрузка'],['wifi','Перезапуск Wi-Fi']],'wd_on=1']],'sys',
   '<div class="btns"><button class="btn gray" type="button" id="bping">Проверить пинг</button></div><pre id="pout" class="hide"></pre>');
  var days=(C.rb_days||'*');
  h+=form('sr','Перезагрузка по расписанию',[['rb_on','Включить','c'],['rb_time','Время (ЧЧ:ММ)','t','04:00','rb_on=1']],'sys','<div class="row" data-if="rb_on=1"><span>Дни</span><span id="rbd">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(function(d,i){var n=(i+1)%7;return'<label><input type="checkbox" value="'+n+'"'+(days=='*'||days.split(',').indexOf(''+n)>=0?' checked':'')+'> '+d+'</label> '}).join('')+'</span></div>');
  h+='<div class="card" id="sp"><h3>Пароль администратора</h3><label class="row"><span>Новый пароль</span><input type="password" id="p1" autocomplete="new-password"></label><label class="row"><span>Ещё раз</span><input type="password" id="p2" autocomplete="new-password"></label><div class="btns"><button class="btn" id="bpw">Сменить пароль</button></div><p class="hint">Тот же пароль для SSH (пользователь root).</p></div>';
  $('#main').innerHTML=h;bindForms();
  var zsel=$('[name=zonename]');
  $('[data-save=st]').onclick=function(){var zz=ZONES.filter(function(x){return x[0]==zsel.value})[0];save($('#st'),'sys',{tz:zz?zz[1]:'UTC0'})};
  $('[data-save=sr]').onclick=function(){var d=[].map.call(document.querySelectorAll('#rbd input:checked'),function(e){return e.value});save($('#sr'),'sys',{rb_days:d.length==7||!d.length?'*':d.sort().join(',')})};
  $('#bsync').onclick=function(){api('settime',{ts:''+Math.floor(Date.now()/1000)}).then(function(){toast('Время установлено');P.sys()})};
  $('#bping').onclick=function(){var p=$('#pout');p.classList.remove('hide');p.textContent='…';api('ping',{host:$('[name=wd_host]').value}).then(function(j){p.textContent=j.out})};
  $('#bpw').onclick=function(){var a=$('#p1').value;if(a.length<4){toast('Минимум 4 символа');return}if(a!=$('#p2').value){toast('Пароли не совпадают');return}api('passwd',{password:a}).then(function(){toast('Пароль изменён');$('#p1').value=$('#p2').value=''}).catch(function(e){toast(e.message)})};
  var me=SEQ;return api('status').then(function(s){if(me!=SEQ)return;$('#now').textContent=s.date})};

P.tools=function(){var h='';
  h+='<div class="card"><h3>Резервная копия настроек</h3><div class="btns"><button class="btn" id="bbk">Скачать архив настроек</button></div>'+
    '<div class="row"><span>Восстановить из файла</span><input type="file" id="frs" accept=".gz,.tgz"></div><div class="btns"><button class="btn gray" id="brs">Загрузить и перезагрузить</button></div></div>';
  h+='<div class="card"><h3>Перезагрузка и сброс</h3><div class="btns"><button class="btn gray" id="bwf">Перезапустить Wi-Fi</button><button class="btn" id="brb">Перезагрузить</button><button class="btn red" id="brst">Сброс к заводским</button></div><p class="hint">После сброса: http://192.168.1.10, пароль admin, Wi-Fi REP9345 / 12345678.</p></div>';
  h+='<div class="card"><h3>Прошивка</h3><div id="fwi">…</div><div class="note">Обновление прошивки через веб-интерфейс не поддерживается: раздел ядра начинается с адреса 0x28000, он не выровнен по блоку 64 КБ, поэтому ядро защищено от записи. Новую прошивку записывайте программатором CH341A (см. README). Настройки при этом можно сохранить кнопкой «Скачать архив настроек».</div></div>';
  h+='<div class="card"><h3>Системный журнал</h3><div class="btns"><button class="btn gray" id="blog">Обновить</button></div><pre id="logo">…</pre></div>';
  $('#main').innerHTML=h;
  $('#bbk').onclick=function(){api('backup').then(function(b){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='rep9345-backup.tar.gz';a.click()})};
  $('#brs').onclick=function(){var f=$('#frs').files[0];if(!f){toast('Выберите файл');return}if(!confirm('Восстановить настройки и перезагрузить?'))return;f.arrayBuffer().then(function(buf){return api('restore',buf,true)}).then(function(j){toast(j.msg)}).catch(function(e){toast(e.message)})};
  $('#brb').onclick=function(){if(confirm('Перезагрузить устройство?'))api('reboot',{}).then(function(){toast('Перезагрузка… (около 1 мин)')})};
  $('#bwf').onclick=function(){api('wifi_restart',{}).then(function(){toast('Wi-Fi перезапускается')})};
  $('#brst').onclick=function(){if(confirm('Сбросить ВСЕ настройки к заводским?'))api('reset',{}).then(function(){toast('Сброс и перезагрузка…')})};
  function lg(){var me=SEQ;api('log').then(function(j){if(me!=SEQ)return;$('#logo').textContent=j.log||'(пусто)'})}$('#blog').onclick=lg;lg();
  var me=SEQ;return api('status').then(function(s){if(me!=SEQ)return;$('#fwi').innerHTML=kv([['Модель',esc(s.model)],['Версия',esc(s.fw)],['Ядро',esc(s.kernel)],['Веб-интерфейс','REP9345 WebUI 1.0']])})};

function go(p){clearTimeout(timer);SEQ++;PAGE=p;document.querySelectorAll('#nav a').forEach(function(a){a.classList.toggle('on',a.getAttribute('href')=='#'+p)});
  (P[p]||P.status)().catch(function(e){if(e&&e.message!='auth')$('#main').innerHTML='<div class="card err">Ошибка: '+esc(e.message)+'</div>'})}
function start(){$('#login').classList.add('hide');$('#app').classList.remove('hide');
  $('#nav').innerHTML=NAV.map(function(n){return'<a href="#'+n[0]+'">'+n[1]+'</a>'}).join('');
  api('get').then(function(j){C=j;go((location.hash||'#status').slice(1))})}
window.onhashchange=function(){if(T)go((location.hash||'#status').slice(1))};
if(T)start();else showLogin();
