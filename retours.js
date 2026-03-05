// ═══════════════════════════════════════════════════════
//  SuperMarché CM — retours.js
//  Gestion des retours et remboursements
// ═══════════════════════════════════════════════════════

var RETOURS = { liste:[], seq:1 };

function initRetours() {
  try {
    var saved = JSON.parse(localStorage.getItem('sm_retours') || 'null');
    if (saved) { RETOURS.liste = saved.liste||[]; RETOURS.seq = saved.seq||1; }
  } catch(e) {}
}

function saveRetours() {
  try { localStorage.setItem('sm_retours', JSON.stringify(RETOURS)); } catch(e) {}
}

function demanderRetour(cmdId) {
  var cmd = typeof CMDS!=='undefined' ? CMDS.find(function(c){ return c.id===cmdId; }) : null;
  if (!cmd) { toast('Commande introuvable','error'); return; }
  // Pré-remplir le formulaire
  var el = document.getElementById('ret-cmd'); if(el) el.value = cmdId;
  var el2 = document.getElementById('ret-client'); if(el2) el2.value = cmd.client||'';
  var el3 = document.getElementById('ret-montant'); if(el3) el3.value = cmd.total||0;
  openM('m-retour');
}

function creerRetour() {
  var cmdId   = document.getElementById('ret-cmd').value.trim();
  var client  = document.getElementById('ret-client').value.trim();
  var raison  = document.getElementById('ret-raison').value;
  var detail  = document.getElementById('ret-detail').value.trim();
  var montant = parseInt(document.getElementById('ret-montant').value)||0;
  var mode    = document.getElementById('ret-mode').value;
  if (!cmdId||!raison||!montant) { toast('Remplissez les champs obligatoires','warning'); return; }

  RETOURS.liste.unshift({
    id: 'RET-'+(RETOURS.seq++),
    cmd_id: cmdId, client: client, raison: raison, detail: detail,
    montant: montant, mode_remb: mode,
    statut: 'en_attente', date: new Date().toLocaleDateString('fr-FR'),
    date_traitement: null
  });
  saveRetours(); renderRetours(); closeM('m-retour');
  toast('Demande de retour créée pour la commande '+cmdId,'success');
  ['ret-cmd','ret-client','ret-detail','ret-montant'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
}

function traiterRetour(id, statut) {
  var r = RETOURS.liste.find(function(x){ return x.id===id; }); if(!r) return;
  r.statut = statut;
  r.date_traitement = new Date().toLocaleDateString('fr-FR');
  // Si approuvé, annuler la commande liée
  if (statut==='approuve' && typeof CMDS!=='undefined') {
    var cmd = CMDS.find(function(c){ return c.id===r.cmd_id; });
    if (cmd) cmd.statut = 'annulee';
    if(typeof renderCmds==='function') renderCmds();
  }
  saveRetours(); renderRetours();
  var msgs = { approuve:'<img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle"> Retour approuvé — remboursement en cours', rejete:'<img src="https://img.icons8.com/ios/18/CE1126/delete-sign.png" alt="non" style="width:14px;height:14px;vertical-align:middle"> Retour rejeté', traite:'<img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle"> Remboursement effectué' };
  toast(msgs[statut]||'Retour mis à jour','success');
}

function renderRetours() {
  var tbody = document.getElementById('retours-tbody');
  if (!tbody) return;
  var statutColors = { en_attente:'#f59e0b', approuve:'#3b82f6', traite:'#10b981', rejete:'#ef4444' };
  var statutLabels = { en_attente:'En attente', approuve:'Approuvé', traite:'Remboursé', rejete:'Rejeté' };
  var raisonsLabels = { defectueux:'Produit défectueux', mauvais_produit:'Mauvais produit livré', non_livre:'Non livré', qualite:'Qualité insuffisante', autre:'Autre raison' };

  // Stats
  var total = RETOURS.liste.length;
  var attente = RETOURS.liste.filter(function(r){ return r.statut==='en_attente'; }).length;
  var montantTotal = RETOURS.liste.filter(function(r){ return r.statut==='traite'; }).reduce(function(s,r){ return s+r.montant; },0);
  var nbEl = document.getElementById('ret-nb-total'); if(nbEl) nbEl.textContent = total;
  var atEl = document.getElementById('ret-nb-attente'); if(atEl) atEl.textContent = attente;
  var moEl = document.getElementById('ret-montant-total'); if(moEl) moEl.textContent = montantTotal.toLocaleString('fr-FR')+' FCFA';

  tbody.innerHTML = RETOURS.liste.length===0
    ? '<tr><td colspan="8" style="text-align:center;color:#999;padding:20px">Aucun retour enregistré</td></tr>'
    : RETOURS.liste.map(function(r){
        var actions = '';
        if(r.statut==='en_attente') {
          actions = '<button class="btn bp bsm" onclick="traiterRetour(\''+r.id+'\',\'approuve\')"><img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle"> Approuver</button> '
                  + '<button class="btn bd bsm" onclick="traiterRetour(\''+r.id+'\',\'rejete\')"><img src="https://img.icons8.com/ios/18/CE1126/delete-sign.png" alt="non" style="width:14px;height:14px;vertical-align:middle"> Rejeter</button>';
        } else if(r.statut==='approuve') {
          actions = '<button class="btn bp bsm" onclick="traiterRetour(\''+r.id+'\',\'traite\')"><img src="https://img.icons8.com/ios/24/007A3D/money.png" alt="argent" style="width:20px;height:20px;vertical-align:middle"> Marquer remboursé</button>';
        }
        return '<tr>'
          + '<td><strong style="color:#007A3D">'+r.id+'</strong></td>'
          + '<td><strong>'+r.client+'</strong><br><span style="font-size:11px;color:#999">'+r.cmd_id+'</span></td>'
          + '<td style="font-size:12px">'+(raisonsLabels[r.raison]||r.raison)+(r.detail?'<br><span style="color:#999">'+r.detail+'</span>':'')+'</td>'
          + '<td style="font-weight:700;color:#ef4444">'+r.montant.toLocaleString('fr-FR')+' FCFA</td>'
          + '<td style="font-size:12px">'+r.mode_remb+'</td>'
          + '<td><span style="background:'+statutColors[r.statut]+';color:#fff;padding:3px 8px;border-radius:20px;font-size:11px">'+statutLabels[r.statut]+'</span></td>'
          + '<td style="font-size:11px;color:#999">'+r.date+'</td>'
          + '<td>'+actions+'</td>'
        + '</tr>';
      }).join('');
}
