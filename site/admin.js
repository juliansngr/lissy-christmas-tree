(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const number = new Intl.NumberFormat('de-DE');
  const time = new Intl.DateTimeFormat('de-DE', {timeZone:'Europe/Berlin', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'});
  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  const callback = new URLSearchParams(location.search);
  const credentials = $('credentials').elements;
  const manual = $('manual-form').elements;
  const png = $('export-png'), pngNames = $('export-names'), pngHint = $('png-hint');
  const defaultHint = pngHint.textContent;
  const prices = [];
  let state, busy = false, getting = false, revision = 0, messageTimer, searchTimer;
  let previousEvents = '', previousPrices = '', previousClient = '';
  let editedPrices = false;
  const {tiers, tierFor} = window.Baum;

  function message(text, error=false) {
    clearTimeout(messageTimer);
    const el = $('message');
    el.classList.toggle('error', error);
    el.textContent = text;
    el.hidden = false;
    messageTimer = setTimeout(() => {el.hidden = true;}, error ? 8000 : 3500);
  }
  function showError(text) {
    const target = !state ? $('login-error') : $('manual').open ? $('manual-error') : null;
    if (!target) return message(text,true);
    target.textContent = text;
    target.hidden = false;
  }
  function status(id,text,look='') {
    $(id).textContent = text;
    $(id).dataset.tone = look;
  }
  function tab(name) {
    $('message').hidden = true;
    for (const button of tabs) {
      const id = button.getAttribute('aria-controls');
      const active = name === id;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      $(id).hidden = !active;
    }
  }
  tabs.forEach((button,index) => {
    button.onclick = () => tab(button.getAttribute('aria-controls'));
    button.onkeydown = e => {
      const navigation = {Home:0,End:tabs.length-1,ArrowRight:(index+1)%tabs.length,ArrowLeft:(index-1+tabs.length)%tabs.length};
      const next = navigation[e.key];
      if (typeof next !== 'number') return;
      e.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    };
  });

  async function copy(value) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      message('Link kopiert');
    } catch {
      $('copy-text').value = value;
      $('copy-dialog').showModal();
      $('copy-text').select();
    }
  }
  function ask(title,description,button,warning=false) {
    const modal = $('question');
    $('question-title').textContent = title;
    $('question-text').textContent = description;
    $('confirm').className = warning ? 'warn' : 'primary';
    $('confirm').textContent = button;
    modal.returnValue = '';
    modal.showModal();
    return new Promise(resolve => {
      modal.onclose = () => resolve(modal.returnValue === 'ok' && !!state);
    });
  }

  const search = $('recent-search');
  const searchTerm = () => state?.names ? search.value.trim() : '';
  function clearSearch() {
    clearTimeout(searchTimer);
    search.value = '';
    $('recent-hint').textContent = '';
  }
  search.oninput = () => {
    clearTimeout(searchTimer);
    $('events').scrollTop = 0;
    $('recent-hint').textContent = 'Suche läuft …';
    searchTimer = setTimeout(() => {
      if (state?.names && !busy) refresh(true);
    },240);
  };

  function signedOut(reason) {
    revision++;
    state = null;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    $('dashboard').hidden = $('startup').hidden = $('message').hidden = true;
    $('auth').hidden = false;
    $('preview').removeAttribute('src');
    $('events').replaceChildren();
    pngNames.checked = false;
    $('export-option').hidden = true;
    pngStatus(defaultHint);
    clearSearch();
    $('copy-text').value = '';
    $('pass').type = 'password';
    $('reveal').setAttribute('aria-pressed','false');
    $('reveal').setAttribute('aria-label','Passwort anzeigen');
    $('login-error').hidden = $('tw-result').hidden = true;
    $('credentials').reset();
    $('manual-form').reset();
    $('pass').value = '';
    previousClient = previousPrices = previousEvents = '';
    editedPrices = false;
    if (reason) showError(reason);
    tab('live');
  }

  async function request(body, term='') {
    const write = Boolean(body);
    const options = write ? {
      method:'POST', headers:{'Content-Type':'application/json','X-Fam':'1'},
      body:JSON.stringify(body)
    } : {};
    let response, data;
    try {
      response = await fetch('/api/admin'+(term ? '?search='+encodeURIComponent(term) : ''), {
        ...options, mode:'same-origin', credentials:'same-origin', referrerPolicy:'same-origin', cache:'no-store',
        signal:AbortSignal.timeout(write ? 45000 : 12000)
      });
      // Vor dem Anmeldeformular zur konfigurierten Regie wechseln. Keine Formulardaten,
      // URL-Parameter oder Fragmente von einer anderen Domain mitnehmen.
      const origin = response.headers.get('X-Fam-Admin-Origin');
      if (origin && origin !== location.origin) {
        location.replace(new URL('/admin', origin).href);
        return null;
      }
      data = await response.json();
    } catch {
      throw new Error('Keine Antwort von der Regie. Prüfe die Verbindung und den aktuellen Stand.');
    }
    if (!response.ok) {
      const error = new Error(data.error || 'Die Anfrage ist fehlgeschlagen.');
      error.code = response.status;
      throw error;
    }
    return data;
  }

  async function refresh(forced=false) {
    if (!forced && (getting || busy || !state || document.hidden)) return;
    const token = ++revision;
    getting = true;
    try {
      const term = searchTerm();
      const next = await request(null,term);
      if (!next || revision !== token || term !== searchTerm()) return;
      const initial = !state;
      if (!next.names || state?.epoch !== next.epoch) {
        clearSearch();
        pngNames.checked = false;
      }
      state = next;
      $('auth').hidden = $('startup').hidden = $('offline').hidden = true;
      $('dashboard').hidden = false;
      status('sync','Synchronisiert','ok');
      if (initial) $('preview').src = '/overlay#preview';
      render();
      if (term && !searchTerm()) await refresh(true);
    } catch (error) {
      if (revision !== token) return;
      if (error.code === 401) signedOut(state ? 'Sitzung abgelaufen. Bitte erneut anmelden.' : '');
      else if (!state) signedOut(error.message);
      else {
        status('sync','Unterbrochen','bad');
        $('offline').hidden = false;
      }
    } finally { getting = false; }
  }

  async function send(action, payload={}, success='') {
    if (busy) return false;
    busy = true;
    revision++;
    document.body.classList.add('saving');
    $('login-error').hidden = $('manual-error').hidden = true;
    try {
      const result = await request({action, ...payload});
      if (!result) return false;
      if (action === 'logout') { signedOut(); return true; }
      if (action === 'twitchConnect') {
        const destination = new URL(result.url);
        if (destination.origin !== 'https://id.twitch.tv') throw new Error('Ungültige Twitch-Adresse.');
        location.assign(destination.href);
        return true;
      }
      if (action === 'login') $('login').reset();
      if (action === 'reset' || payload.names === false || action === 'twitchDisconnect') clearSearch();
      if (action === 'twitchSave') credentials.clientSecret.value = '';
      if (action === 'settings' && payload.prices) editedPrices = false;
      await refresh(true);
      if (success && state) message(success);
      return true;
    } catch (error) {
      if (state && error.code === 401) signedOut('Sitzung abgelaufen. Bitte erneut anmelden.');
      else {
        if (state) await refresh(true);
        showError(error.message);
      }
      return false;
    } finally {
      busy = false;
      document.body.classList.remove('saving');
    }
  }

  function clock() {
    if (!state) return;
    const secs = Math.max(0, Math.floor((Date.now() - state.started) / 1000));
    const pad = x => String(x).padStart(2,'0');
    $('elapsed').textContent = state.started ?
      [Math.floor(secs/3600), Math.floor(secs/60)%60, secs%60].map(pad).join(':') : '00:00:00';
  }

  function recent() {
    const {epoch} = state;
    const term = searchTerm();
    const n = state.recent.length;
    $('recent-filter').hidden = !state.names;
    $('recent-hint').textContent = !term ? 'Die letzten 100 Cheers · Suche im gesamten Baum' :
      n >= 100 ? 'Maximal 100 Treffer. Bitte die Suche eingrenzen.' : n+' Treffer im gesamten Baum';
    const hash = JSON.stringify([state.recent,state.names,epoch,term]);
    if (hash === previousEvents) return;
    previousEvents = hash;
    const container = $('events');
    container.replaceChildren();
    if (!state.recent.length) {
      const empty = document.createElement('p');
      empty.className = 'empty muted';
      empty.textContent = term ? 'Kein sichtbarer Name passt zur Suche.' : 'Keine aktuellen Cheers vorhanden.';
      container.append(empty);
      return;
    }
    for (const {seq,name,bits,stamp,manual} of state.recent) {
      const row = document.createElement('div');
      row.className = 'event';
      const who = document.createElement('span');
      who.textContent = name || 'Anonym';
      who.className = 'author';
      const details = document.createElement('small');
      details.textContent = (manual ? 'Manuell' : 'Twitch') + (stamp ? ' · '+time.format(Number(stamp)) : '');
      who.append(details);
      const amount = document.createElement('strong');
      amount.textContent = number.format(bits)+' Bits';
      row.append(who,amount);
      if (name) {
        const remove = document.createElement('button');
        remove.textContent = 'Name löschen';
        remove.className = 'bare danger';
        remove.onclick = async () => {
          if (await ask('Name löschen?', 'Der Name „'+name+'“ wird dauerhaft von diesem Anhänger entfernt. Der Baumschmuck bleibt erhalten.', 'Name löschen',true)) {
            if (state.epoch !== epoch) return message('Der Baum wurde inzwischen zurückgesetzt.',true);
            await send('redact',{seq,epoch},'Name gelöscht');
          }
        };
        row.append(remove);
      }
      container.append(row);
    }
  }

  function twitch(t) {
    const active = t.status === 'enabled';
    const pending = ['pending','webhook_callback_verification_pending'].includes(t.status);
    const linked = Boolean(t.login);
    const texts = {
      authorization_revoked:'Twitch-Zugriff widerrufen',
      notification_failures_exceeded:'Zustellung wiederholt fehlgeschlagen',
      webhook_callback_verification_failed:'Webhook-Prüfung fehlgeschlagen',
      user_removed:'Konto entfernt',missing:'Abo fehlt'
    };
    const label = active ? 'Verbunden' : pending ? 'Wird geprüft' : linked ? 'Unterbrochen' : 'Nicht verbunden';
    const tone = active ? 'ok' : !linked || pending ? '' : 'bad';
    status('tw-status',label,tone);
    $('tw-dot').dataset.tone = tone;
    $('channel').textContent = (linked ? '@'+t.login : 'Twitch') + ' · ' + (active ? 'Cheer-Abo aktiv' : label);
    $('twitch-shortcut').textContent = linked ? 'Verwalten' : 'Einrichten';
    $('account').textContent = linked ? '@'+t.login : 'Kanal verbinden';
    const issue = texts[t.status] || 'Verbindung unterbrochen';
    $('tw-detail').textContent = active
      ? 'Das Abo für Cheers ist aktiv. Die Aktion lässt sich in der Übersicht steuern.'
      : pending ? 'Twitch prüft den Webhook. Warte kurz und prüfe dann den Status.'
      : linked ? issue+'. Prüfe den Status oder trenne den Kanal und verbinde ihn erneut.'
      : !t.canConnect ? 'Nach der Veröffentlichung könnt ihr hier euer Twitch-Konto verbinden.'
      : t.configured ? 'Melde dich bei Twitch mit dem Konto des Kanals an, der die Cheers empfängt.'
      : 'Speichere zuerst die Zugangsdaten deiner Twitch-App.';
    $('disconnect').hidden = $('check').hidden = !linked;
    $('connect').hidden = linked;
    $('connect').disabled = !t.canConnect || !t.configured;
    $('local-info').hidden = t.canConnect;
    $('config-info').textContent = linked ? 'Vor einer Änderung der Zugangsdaten zuerst den Kanal trennen.'
      : t.configured ? 'Zugang hinterlegt. Zum Ändern beide Felder ausfüllen.' : 'Nutze die Daten deiner Twitch-App.';
    $('credentials').hidden = linked;
    if (previousClient !== t.clientId) {
      credentials.clientId.value = t.clientId || '';
      previousClient = t.clientId;
    }
    if ($('redirect').value !== t.redirect) $('redirect').value = t.redirect;
    if ($('callback').value !== t.callback) $('callback').value = t.callback;
  }

  function render() {
    const s = state;
    status('status', s.live ? 'Aktiv' : s.started ? 'Pausiert' : 'Bereit', s.live ? 'ok' : '');
    status('scene-status', s.visible ? 'Sichtbar' : 'Ausgeblendet', s.visible ? 'ok' : '');
    $('storage').textContent = s.storage === 'SQLite' ? 'Lokal gespeichert · SQLite' : 'Speicher · '+s.storage;
    $('count').textContent = number.format(s.count);
    $('sum').textContent = number.format(s.totalBits);
    $('community-link').href = s.publicUrl;
    $('run').querySelector('span').textContent = s.live ? 'Aktion pausieren' : s.started ? 'Fortsetzen' : 'Aktion starten';
    $('run').querySelector('use').setAttribute('href',s.live ? '#pause' : '#play');
    for (const key of ['visible','effects','names']) $(key).checked = s[key];
    $('sender').hidden = !s.names;
    $('export-option').hidden = !s.names;
    if (!s.names) manual.name.value = '';
    manual.bits.min = s.prices[0];
    const hash = JSON.stringify(s.prices);
    if (!editedPrices && previousPrices !== hash) {
      setPrices(s.prices);
      previousPrices = hash;
    }
    clock();
    recent();
    twitch(s.twitch);
    if ($('manual').open) previewTier();
  }

  $('login').onsubmit = e => {
    e.preventDefault();
    send('login',Object.fromEntries(new FormData(e.target)));
  };
  $('reveal').onclick = () => {
    const show = $('pass').type === 'password';
    $('pass').type = show ? 'text' : 'password';
    $('reveal').setAttribute('aria-pressed',String(show));
    $('reveal').setAttribute('aria-label',show?'Passwort ausblenden':'Passwort anzeigen');
  };
  $('logout').onclick = () => send('logout');
  $('copy-obs').onclick = () => copy(state.overlayUrl);
  function pngStatus(text, tone='') {
    pngHint.className = tone;
    pngHint.textContent = text;
  }
  pngNames.onchange = () => pngStatus(defaultHint);
  png.onclick = async () => {
    if (!state || busy || png.disabled) return;
    const epoch = state.epoch;
    const names = state.names && pngNames.checked;
    png.disabled = pngNames.disabled = true;
    png.setAttribute('aria-busy','true');
    png.querySelector('span').textContent = 'PNG wird erstellt …';
    pngStatus('Aktueller Baum wird geladen …');
    try {
      // Auch bei bereits geladenem Modul vor jedem Download die Sitzung prüfen.
      const response = await fetch('/api/export',{
        credentials:'same-origin',mode:'same-origin',cache:'no-store',
        signal:AbortSignal.timeout(12000)
      });
      if (response.status === 401) return signedOut('Sitzung abgelaufen. Bitte erneut anmelden.');
      if (!response.ok) throw new Error();
      const snapshot = await response.json();
      if (!state) return;
      if (typeof snapshot.layout !== 'string' || snapshot.epoch !== epoch || state.epoch !== epoch ||
          (names && (!state.names || !snapshot.names))) {
        pngStatus('Der Baum oder die Freigabe hat sich geändert. Bitte erneut versuchen.','error');
        await refresh();
        return;
      }
      pngStatus('Das Bild wird vorbereitet …');
      const {default:pngExport}=await import('/api/export?module');
      if (!state || state.epoch!==epoch || (names&&!state.names)) return;
      await pngExport.download(snapshot,{names});
      if (state) pngStatus('PNG-Download gestartet.','success');
    } catch {
      if (state) pngStatus('PNG konnte nicht erstellt werden. Bitte erneut versuchen.','error');
    } finally {
      png.disabled = pngNames.disabled = false;
      png.setAttribute('aria-busy','false');
      png.querySelector('span').textContent = 'Baum als PNG';
    }
  };
  $('twitch-shortcut').onclick = () => {
    tab('twitch');
    $('tab-twitch').focus();
  };
  $('run').onclick = async () => {
    if (state.live) {
      if (await ask('Aktion pausieren?', 'Cheers während der Pause werden nicht nachgetragen. Um nur den Baum im Stream auszublenden, schalte die Sichtbarkeit in OBS aus.', 'Pausieren')) {
        await send('stop',{},'Aktion pausiert');
      }
    } else {
      if (state.twitch.status !== 'enabled' && !await ask('Ohne Twitch starten?', 'Es ist kein aktives Cheer-Abo verbunden. Bis zur Verbindung kannst du Einträge nur manuell ergänzen.', 'Manuell starten')) return;
      await send('start',{},'Aktion aktiv');
    }
  };
  $('reset').onclick = async () => {
    if (state.live) return message('Pausiere die Aktion, bevor du den Baum zurücksetzt.',true);
    if (await ask('Baum zurücksetzen?', 'Alle Anhänger und Cheers am aktuellen Baum werden dauerhaft gelöscht. Das lässt sich nicht rückgängig machen.', 'Dauerhaft leeren',true)) {
      await send('reset',{confirm:'RESET'},'Baum zurückgesetzt');
    }
  };
  $('finale').onclick = async () => {
    if (!state.effects) return message('Schalte zuerst die Lichteffekte ein.',true);
    if (!state.count) return message('Hänge vor dem Finale mindestens einen Anhänger auf.',true);
    const text = state.visible ? 'Die Lichtwelle läuft einmal auf dem Baum. Die Aktion läuft wie bisher weiter.' :
      'Der Baum ist in OBS ausgeblendet. Die Lichtwelle ist nur auf der Community-Seite sichtbar.';
    if (await ask('Finale auslösen?', text, 'Finale auslösen')) await send('finale',{},'Finale ausgelöst');
  };
  for (const key of ['visible','effects','names']) {
    $(key).onchange = async () => {
      const value = $(key).checked;
      $(key).checked = state[key];
      if (busy) return;
      if (key === 'names') {
        const ok = value ?
          await ask('Details veröffentlichen?', 'Die Website zeigt künftig freigegebene Namen mit Bits und Uhrzeit. Aktiviere dies nur bei geklärter Freigabe und Datenschutzhinweisen. Anonyme Cheers bleiben anonym.', 'Veröffentlichen') :
          await ask('Details ausblenden?', 'Gespeicherte Namen werden dauerhaft gelöscht. Die Anhänger bleiben am Baum.', 'Namen löschen',true);
        if (!ok) return;
      }
      await send('settings',{[key]:value},'Einstellung gespeichert');
    };
  }

  function previewTier() {
    const tier = tierFor(manual.bits.valueAsNumber,state.prices);
    $('manual-tier').innerHTML = tier ? window.ornament(tier.icon)+'<span>'+tier.name+'</span>' : '';
  }
  $('open-add').onclick = () => {
    $('manual-form').reset();
    manual.bits.value = state.prices[0];
    $('manual-error').hidden = true;
    previewTier();
    $('manual').showModal();
  };
  manual.bits.oninput = previewTier;
  $('close-manual').onclick = () => $('manual').close();
  $('manual-form').onsubmit = async e => {
    e.preventDefault();
    if (await send('add',{name:state.names?manual.name.value.trim():'',bits:manual.bits.valueAsNumber},'Anhänger ergänzt')) $('manual').close();
  };

  function setPrices(values) {
    prices.forEach((input,i) => {
      input.value = values[i];
      input.setCustomValidity('');
    });
  }
  for (const t of tiers) {
    const label = document.createElement('label');
    label.innerHTML = window.ornament(t.icon)+'<span>'+t.name+'</span><input type="number" inputmode="numeric" min="1" max="1000000" step="1" required><small>Bits</small>';
    const input = label.querySelector('input');
    prices.push(input);
    input.oninput = () => {
      editedPrices = true;
      prices.forEach(el => el.setCustomValidity(''));
    };
    $('price-grid').append(label);
  }
  $('defaults').onclick = () => {
    setPrices(tiers.map(t=>t.bits));
    editedPrices = true;
    message('Standardwerte geladen. Zum Übernehmen die Stufen speichern.');
  };
  $('price-form').onsubmit = async e => {
    e.preventDefault();
    const values = prices.map(el=>el.valueAsNumber);
    const issue = values.findIndex((value,i)=>i>0 && value <= values[i-1]);
    if (issue !== -1) {
      prices[issue].setCustomValidity('Der Wert muss höher als '+number.format(values[issue-1])+' sein.');
      prices[issue].reportValidity();
      return;
    }
    await send('settings',{prices:values},'Stufen gespeichert');
  };

  for (const field of ['redirect','callback']) {
    $('copy-'+field).onclick = () => copy($(field).value);
    $(field).onclick = () => $(field).select();
  }
  $('credentials').onsubmit = async e => {
    e.preventDefault();
    await send('twitchSave',{clientId:credentials.clientId.value.trim(), clientSecret:credentials.clientSecret.value.trim()},'Zugang gespeichert');
  };
  $('connect').onclick = () => send('twitchConnect');
  $('check').onclick = () => send('twitchCheck',{},'Status aktualisiert');
  $('disconnect').onclick = async () => {
    if (await ask('Twitch trennen?', 'Neue Cheers werden nicht mehr automatisch erfasst. Alle gespeicherten Namen werden gelöscht. Die Anhänger bleiben am Baum.', 'Kanal trennen',true)) {
      await send('twitchDisconnect',{},'Twitch getrennt');
    }
  };

  if (callback.has('twitch')) history.replaceState(null,'','/admin');
  refresh(true).then(()=>{
    if (state && callback.has('twitch')) {
      tab('twitch');
      const success = callback.get('twitch') === 'ok';
      $('tw-result').textContent = success ? 'Twitch-Autorisierung abgeschlossen. Prüfe den Abo-Status.' : (callback.get('reason') || 'Twitch-Verbindung fehlgeschlagen.');
      $('tw-result').classList.toggle('error',!success);
      $('tw-result').hidden = false;
    }
  });
  setInterval(refresh,4000);
  setInterval(clock,1000);
  document.addEventListener('visibilitychange',() => {
    if (!document.hidden) refresh();
  });
})();
