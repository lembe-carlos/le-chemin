// ═══════════════════════════════════════════════════════
//  SuperMarché CM — fidelite.js
//  Programme de fidélité clients (points, niveaux, historique)
// ═══════════════════════════════════════════════════════

var FIDELITE = {
  // 1 point par 100 FCFA dépensé
  taux: 100,
  // Niveaux
  niveaux: [
    { nom:'Bronze',   min:0,    couleur:'#cd7f32', avantage:'5% de réduction sur les prochains achats' },
    { nom:'Argent',   min:500,  couleur:'#9ca3af', avantage:'8% + livraison gratuite dès 10 000 FCFA' },
    { nom:'Or',       min:2000, couleur:'#f59e0b', avantage:'12% + livraison gratuite + priorité commande' },
    { nom:'Platine',  min:5000, couleur:'#6366f1', avantage:'15% + livreur dédié + support 24h/24' },
  ],
  clients: [],
  seq: 1
};

function initFidelite() {
  try {
    var saved = JSON.parse(localStorage.getItem('sm_fidelite') || 'null');
    if (saved) { FIDELITE.clients = saved.clients || []; FIDELITE.seq = saved.seq || 1; }
  } catch(e) {}
}

function saveFidelite() {
  try { localStorage.setItem('sm_fidelite', JSON.stringify({ clients:FIDELITE.clients, seq:FIDELITE.seq })); } catch(e) {}
}

function getNiveauClient(points) {
  var niveau = FIDELITE.niveaux[0];
  FIDELITE.niveaux.forEach(function(n){ if(points >= n.min) niveau = n; });
  return niveau;
}

function getOrCreateClient(tel, nom) {
  var client = FIDELITE.clients.find(function(c){ return c.tel === tel; });
  if (!client) {
    client = { id:FIDELITE.seq++, nom:nom||'Client', tel:tel, points:0, total_achats:0, nb_commandes:0, historique:[], date_inscription:new Date().toLocaleDateString('fr-FR') };
    FIDELITE.clients.push(client);
  }
  return client;
}

function ajouterPoints(tel, nom, montant, cmdId) {
  if (!tel) return;
  var points = Math.floor(montant / FIDELITE.taux);
  if (points <= 0) return;
  var client = getOrCreateClient(tel, nom);
  client.points += points;
  client.total_achats += montant;
  client.nb_commandes++;
  client.historique.unshift({ date:new Date().toLocaleDateString('fr-FR'), action:'+'+points+' pts', detail:'Commande '+cmdId+' — '+montant.toLocaleString('fr-FR')+' FCFA', solde:client.points });
  saveFidelite();

  // SMS points fidélité
  if (tel && points > 0) {
    fetch('https://supermarche-cm-backend-production.up.railway.app/sms/custom', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ tel: tel, message: '🎉 '+nom+', vous avez gagné +'+points+' points fidélité ! Total : '+client.points+' points. SuperMarché CM' })
    }).catch(function(){});
  }

  return { client:client, points:points, niveau:getNiveauClient(client.points) };
}

function utiliserPoints(tel, pointsAUtiliser) {
  var client = FIDELITE.clients.find(function(c){ return c.tel===tel; });
  if (!client || client.points < pointsAUtiliser) return false;
  var valeur = pointsAUtiliser * 10; // 1 point = 10 FCFA
  client.points -= pointsAUtiliser;
  client.historique.unshift({ date:new Date().toLocaleDateString('fr-FR'), action:'-'+pointsAUtiliser+' pts', detail:'Remise de '+valeur.toLocaleString('fr-FR')+' FCFA utilisée', solde:client.points });
  saveFidelite();
  return valeur;
}

function renderFideliteClients() {
  var tbody = document.getElementById('fidelite-tbody');
  if (!tbody) return;
  var sorted = FIDELITE.clients.slice().sort(function(a,b){ return b.points - a.points; });
  tbody.innerHTML = sorted.length === 0
    ? '<tr><td colspan="7" style="text-align:center;color:#999;padding:20px">Aucun client fidélité enregistré</td></tr>'
    : sorted.map(function(c, i){
        var niveau = getNiveauClient(c.points);
        var prochainNiveau = FIDELITE.niveaux.find(function(n){ return n.min > c.points; });
        var progressPct = prochainNiveau ? Math.min(100, Math.round((c.points/prochainNiveau.min)*100)) : 100;
        return '<tr>'
          + '<td style="font-weight:700;color:#007A3D">#'+(i+1)+'</td>'
          + '<td><strong>'+c.nom+'</strong><br><span style="font-size:11px;color:#999">'+c.tel+'</span></td>'
          + '<td><div style="display:flex;align-items:center;gap:6px">'
            + '<div style="width:10px;height:10px;border-radius:50%;background:'+niveau.couleur+'"></div>'
            + '<span style="font-weight:700;color:'+niveau.couleur+'">'+niveau.nom+'</span>'
          + '</div></td>'
          + '<td><strong style="color:#007A3D;font-size:15px">'+c.points.toLocaleString('fr-FR')+'</strong> pts'
            + (prochainNiveau ? '<br><div style="background:#e5e7eb;border-radius:4px;height:4px;margin-top:4px"><div style="background:'+niveau.couleur+';width:'+progressPct+'%;height:4px;border-radius:4px"></div></div>' : '<br><span style="font-size:10px;color:#f59e0b">Niveau max !</span>')
          + '</td>'
          + '<td style="font-size:12px">'+c.nb_commandes+' cmd<br>'+c.total_achats.toLocaleString('fr-FR')+' FCFA</td>'
          + '<td style="font-size:11px;color:#999">'+c.date_inscription+'</td>'
          + '<td><button class="btn bo bsm" onclick="voirHistoriqueClient(\''+c.tel+'\')">Historique</button></td>'
        + '</tr>';
      }).join('');

  // Stats globales
  var totalPts = FIDELITE.clients.reduce(function(s,c){ return s+c.points; },0);
  var nbEl = document.getElementById('fidel-nb'); if(nbEl) nbEl.textContent = FIDELITE.clients.length;
  var ptEl = document.getElementById('fidel-pts'); if(ptEl) ptEl.textContent = totalPts.toLocaleString('fr-FR');
}

function voirHistoriqueClient(tel) {
  var client = FIDELITE.clients.find(function(c){ return c.tel===tel; });
  if (!client) return;
  var niveau = getNiveauClient(client.points);
  var html = '<div style="padding:16px">'
    + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">'
    + '<div style="background:'+niveau.couleur+';color:#fff;padding:8px 14px;border-radius:30px;font-weight:700">'+niveau.nom+'</div>'
    + '<div><strong>'+client.nom+'</strong><br><span style="color:#999;font-size:12px">'+client.tel+'</span></div>'
    + '<div style="margin-left:auto;text-align:right"><div style="font-size:22px;font-weight:800;color:#007A3D">'+client.points+'</div><div style="font-size:11px;color:#999">points</div></div>'
    + '</div>';
  html += '<div style="font-size:12px;font-weight:600;color:#999;margin-bottom:8px;text-transform:uppercase">Historique des transactions</div>';
  html += '<div style="max-height:300px;overflow-y:auto">';
  client.historique.forEach(function(h){
    var isPlus = h.action.startsWith('+');
    html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f0f0f0">'
      + '<div><div style="font-weight:600;font-size:13px">'+h.detail+'</div><div style="font-size:11px;color:#999">'+h.date+'</div></div>'
      + '<div style="font-weight:700;color:'+(isPlus?'#007A3D':'#ef4444')+';font-size:14px">'+h.action+'</div>'
    + '</div>';
  });
  html += '</div></div>';
  var modal = document.getElementById('m-fidelite-histo');
  if (modal) { modal.querySelector('.mdl').innerHTML = '<div class="mh"><h3>Fiche client</h3><button class="cbtn" onclick="closeM(\'m-fidelite-histo\')"><img src="https://img.icons8.com/ios/18/CE1126/delete-sign.png" alt="fermer" style="width:14px;height:14px;vertical-align:middle"></button></div>' + html; openM('m-fidelite-histo'); }
}
