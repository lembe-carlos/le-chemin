// ═══════════════════════════════════════════════════════
//  SuperMarché CM — livraisons.js
//  Gestion des livraisons, assignation livreurs, suivi
// ═══════════════════════════════════════════════════════

var LIVRAISONS = {
  liste: [],
  seq: 1,
  // Créneaux horaires disponibles
  creneaux: ['08h-10h','10h-12h','12h-14h','14h-16h','16h-18h','18h-20h'],
};

function initLivraisons() {
  try {
    var saved = JSON.parse(localStorage.getItem('sm_livraisons') || 'null');
    if (saved) { LIVRAISONS.liste = saved.liste || []; LIVRAISONS.seq = saved.seq || 1; }
    // Sync depuis commandes existantes
    syncLivraisonsDepuisCommandes();
  } catch(e) {}
}

function saveLivraisons() {
  try { localStorage.setItem('sm_livraisons', JSON.stringify({ liste:LIVRAISONS.liste, seq:LIVRAISONS.seq })); } catch(e) {}
}

function syncLivraisonsDepuisCommandes() {
  // Créer une livraison pour chaque commande confirmée sans livraison
  if (typeof CMDS === 'undefined') return;
  CMDS.forEach(function(cmd) {
    if (cmd.statut === 'confirmee' || cmd.statut === 'livraison') {
      var existe = LIVRAISONS.liste.find(function(l){ return l.cmd_id === cmd.id; });
      if (!existe) {
        LIVRAISONS.liste.push({
          id: 'LIV-' + (LIVRAISONS.seq++),
          cmd_id: cmd.id,
          client: cmd.client,
          tel: cmd.tel,
          adresse: cmd.notes ? cmd.notes.split('|')[0] : 'Adresse à confirmer',
          ville: cmd.sm || 'Yaoundé',
          total: cmd.total || 0,
          statut: cmd.statut === 'livraison' ? 'en_route' : 'en_attente',
          livreur_id: null,
          livreur_nom: null,
          creneau: null,
          date_livraison: null,
          date_creation: cmd.date || new Date().toLocaleDateString('fr-FR'),
          notes: ''
        });
      }
    }
  });
  saveLivraisons();
}

function creerLivraison(cmd) {
  var liv = {
    id: 'LIV-' + (LIVRAISONS.seq++),
    cmd_id: cmd.id,
    client: cmd.client,
    tel: cmd.tel,
    adresse: cmd.adresse || 'À confirmer',
    ville: cmd.ville || cmd.sm || 'Yaoundé',
    total: cmd.total || 0,
    statut: 'en_attente',
    livreur_id: null,
    livreur_nom: null,
    creneau: null,
    date_livraison: new Date().toLocaleDateString('fr-FR'),
    date_creation: new Date().toLocaleString('fr-FR'),
    notes: cmd.notes || ''
  };
  LIVRAISONS.liste.unshift(liv);
  saveLivraisons();
  return liv;
}

function assignerLivreur(livId, livreurId) {
  var liv = LIVRAISONS.liste.find(function(l){ return l.id===livId; }); if(!liv) return;
  var livreur = typeof USERS !== 'undefined' ? USERS.comptes.find(function(u){ return u.id===livreurId && u.role==='livreur'; }) : null;
  if (!livreur) { toast('Livreur introuvable','error'); return; }
  liv.livreur_id  = livreurId;
  liv.livreur_nom = livreur.nom;
  liv.statut      = 'assignee';
  saveLivraisons();
  renderLivraisons();
  toast('Livraison assignée à '+livreur.nom,'success');
  if(typeof addNotif==='function') addNotif('Livraison '+livId+' assignée à '+livreur.nom,'green');
}

function mettreAJourStatutLivraison(livId, statut) {
  var liv = LIVRAISONS.liste.find(function(l){ return l.id===livId; }); if(!liv) return;
  liv.statut = statut;
  if (statut === 'livree') liv.date_livraison_reelle = new Date().toLocaleString('fr-FR');
  saveLivraisons();
  // Sync statut commande
  if (typeof CMDS !== 'undefined') {
    var cmd = CMDS.find(function(c){ return c.id===liv.cmd_id; });
    if (cmd) {
      cmd.statut = statut === 'en_route' ? 'livraison' : statut === 'livree' ? 'livree' : cmd.statut;
      if(typeof updateBadgeCmd==='function') updateBadgeCmd();
      if(typeof renderCmds==='function') renderCmds();
    }
  }
  renderLivraisons();
  var msgs = { assignee:'Assignée', en_route:'En route', livree:'Livrée <img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle">', echec:'Échec livraison' };
  toast('Livraison '+livId+' : '+msgs[statut],'success');
  // Points fidélité si livraison réussie
  if (statut === 'livree' && typeof ajouterPoints === 'function') {
    ajouterPoints(liv.tel, liv.client, liv.total, liv.cmd_id);
  }
}

function renderLivraisons() {
  var tbody = document.getElementById('livraisons-tbody');
  if (!tbody) return;
  var filtre = document.getElementById('liv-filtre') ? document.getElementById('liv-filtre').value : 'tous';
  var liste = LIVRAISONS.liste.filter(function(l){ return filtre==='tous' || l.statut===filtre; });

  // Stats
  var stats = { en_attente:0, assignee:0, en_route:0, livree:0, echec:0 };
  LIVRAISONS.liste.forEach(function(l){ if(stats[l.statut]!==undefined) stats[l.statut]++; });
  ['en_attente','assignee','en_route','livree','echec'].forEach(function(s){
    var el = document.getElementById('liv-stat-'+s); if(el) el.textContent = stats[s];
  });

  var statutColors = { en_attente:'#f59e0b', assignee:'#3b82f6', en_route:'#8b5cf6', livree:'#10b981', echec:'#ef4444' };
  var statutLabels = { en_attente:'En attente', assignee:'Assignée', en_route:'En route', livree:'Livrée', echec:'Échec' };

  tbody.innerHTML = liste.length === 0
    ? '<tr><td colspan="8" style="text-align:center;color:#999;padding:20px">Aucune livraison trouvée</td></tr>'
    : liste.map(function(l){
        // Livreurs disponibles
        var livreurs = typeof USERS !== 'undefined'
          ? USERS.comptes.filter(function(u){ return u.role==='livreur'&&u.actif; })
          : [];
        var selectLiv = '<select onchange="assignerLivreur(\''+l.id+'\', parseInt(this.value))" style="font-size:11px;padding:3px;border-radius:6px;border:1px solid #ddd">'
          + '<option value="">-- Choisir --</option>'
          + livreurs.map(function(u){ return '<option value="'+u.id+'"'+(l.livreur_id===u.id?' selected':'')+'>'+u.nom+'</option>'; }).join('')
          + '</select>';

        var actions = '';
        if (l.statut==='assignee') actions += '<button class="btn bo bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'en_route\')"><img src="https://img.icons8.com/ios/18/007A3D/play.png" alt="demarrer" style="width:14px;height:14px;vertical-align:middle"> En route</button> ';
        if (l.statut==='en_route') actions += '<button class="btn bp bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'livree\')"><img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle"> Livrée</button> <button class="btn bd bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'echec\')"><img src="https://img.icons8.com/ios/18/CE1126/delete-sign.png" alt="non" style="width:14px;height:14px;vertical-align:middle"> Échec</button>';
        if (l.statut==='echec') actions += '<button class="btn bo bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'en_attente\')"><img src="https://img.icons8.com/ios/18/007A3D/refresh.png" alt="relancer" style="width:14px;height:14px;vertical-align:middle"> Réessayer</button>';

        return '<tr>'
          + '<td><strong style="font-size:12px;color:#007A3D">'+l.id+'</strong><br><span style="font-size:10px;color:#999">'+l.cmd_id+'</span></td>'
          + '<td><strong>'+l.client+'</strong><br><span style="font-size:11px;color:#999">'+l.tel+'</span></td>'
          + '<td style="font-size:12px">'+l.adresse+'<br><span style="color:#007A3D;font-weight:600">'+l.ville+'</span></td>'
          + '<td style="font-weight:700;color:#007A3D">'+l.total.toLocaleString('fr-FR')+' FCFA</td>'
          + '<td>'+selectLiv+'<br><span style="font-size:11px;color:#666">'+(l.livreur_nom||'Non assigné')+'</span></td>'
          + '<td><span style="background:'+statutColors[l.statut]+';color:#fff;padding:3px 8px;border-radius:20px;font-size:11px;font-weight:700">'+statutLabels[l.statut]+'</span></td>'
          + '<td style="font-size:11px;color:#999">'+l.date_creation+'</td>'
          + '<td>'+actions+'</td>'
        + '</tr>';
      }).join('');
}

// Vue livreur (page simplifiée pour livreurs connectés)
function renderVueLivreur() {
  var container = document.getElementById('vue-livreur');
  if (!container || typeof USERS==='undefined' || !USERS.currentUser) return;
  var livId = USERS.currentUser.id;
  var mesCours = LIVRAISONS.liste.filter(function(l){ return l.livreur_id===livId && l.statut!=='livree'; });
  var historique = LIVRAISONS.liste.filter(function(l){ return l.livreur_id===livId && l.statut==='livree'; });

  container.innerHTML = '<div style="padding:16px">'
    + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px">'
    + '<div class="cd" style="text-align:center"><div style="font-size:28px;font-weight:800;color:#007A3D">'+mesCours.length+'</div><div style="font-size:12px;color:#999">En cours</div></div>'
    + '<div class="cd" style="text-align:center"><div style="font-size:28px;font-weight:800;color:#10b981">'+historique.length+'</div><div style="font-size:12px;color:#999">Livrées</div></div>'
    + '<div class="cd" style="text-align:center"><div style="font-size:28px;font-weight:800;color:#f59e0b">'+mesCours.filter(function(l){return l.statut==='assignee';}).length+'</div><div style="font-size:12px;color:#999">En attente</div></div>'
    + '</div>'
    + '<h3 style="margin-bottom:12px">Mes livraisons du jour</h3>'
    + (mesCours.length === 0 ? '<p style="color:#999;text-align:center;padding:20px">Aucune livraison assignée</p>' :
      mesCours.map(function(l){
        return '<div class="cd" style="margin-bottom:12px">'
          + '<div style="display:flex;justify-content:space-between;align-items:flex-start">'
          + '<div><strong>'+l.client+'</strong> — '+l.tel
          + '<br><span style="color:#007A3D"><img src="https://img.icons8.com/ios/24/007A3D/place-marker.png" alt="adresse" style="width:18px;height:18px;vertical-align:middle"> '+l.adresse+', '+l.ville+'</span>'
          + '<br><span style="color:#666;font-size:12px"><img src="https://img.icons8.com/ios/24/007A3D/money.png" alt="argent" style="width:20px;height:20px;vertical-align:middle"> '+l.total.toLocaleString('fr-FR')+' FCFA</span>'
          + '</div>'
          + '<span style="background:'+(l.statut==='en_route'?'#8b5cf6':'#3b82f6')+';color:#fff;padding:3px 8px;border-radius:20px;font-size:11px">'+(l.statut==='en_route'?'En route':'Assignée')+'</span>'
          + '</div>'
          + '<div style="display:flex;gap:8px;margin-top:10px">'
          + '<a href="tel:'+l.tel+'" class="btn bo bsm"><img src="https://img.icons8.com/ios/24/007A3D/phone.png" alt="telephone" style="width:20px;height:20px;vertical-align:middle"> Appeler</a>'
          + '<a href="https://wa.me/'+l.tel.replace(/\D/g,'')+'" target="_blank" class="btn bo bsm"><img src="https://img.icons8.com/ios/24/007A3D/chat.png" alt="message" style="width:20px;height:20px;vertical-align:middle"> WhatsApp</a>'
          + (l.statut==='assignee' ? '<button class="btn bp bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'en_route\')"><img src="https://img.icons8.com/ios/18/007A3D/play.png" alt="demarrer" style="width:14px;height:14px;vertical-align:middle"> Démarrer</button>' : '')
          + (l.statut==='en_route' ? '<button class="btn bp bsm" onclick="mettreAJourStatutLivraison(\''+l.id+'\',\'livree\')"><img src="https://img.icons8.com/ios/18/007A3D/checkmark.png" alt="ok" style="width:14px;height:14px;vertical-align:middle"> Livré</button>' : '')
          + '</div></div>';
      }).join(''))
    + '</div>';
}
