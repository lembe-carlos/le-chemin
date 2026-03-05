// ═══════════════════════════════════════════════════════
//  SuperMarché CM — multi-users.js
//  Gestion multi-utilisateurs : Gérant, Caissier, Livreur
// ═══════════════════════════════════════════════════════

var USERS = {
  comptes: [
    { id:1, nom:'Admin Principal', email:'admin@supermarche.cm', pwd:'Admin123!', role:'gerant', sm:'Tous', actif:true, derniere_co:null },
    
    
  ],
  seq: 4,
  currentUser: null,

  // Permissions par rôle
  permissions: {
    gerant:   ['dashboard','supermarches','produits','achats','commandes','ventes','employes','fournisseurs','rapports','reseaux','livraison','confidentialite','faq','parametres','livraisons_admin','promotions','fidelite','utilisateurs','retours','stats_clients','livreurs'],
    caissier: ['dashboard','produits','ventes','commandes','fidelite'],
    livreur:  ['livraisons_livreur']
  }
};

function initUsers() {
  try {
    var saved = JSON.parse(localStorage.getItem('sm_users') || 'null');
    if (saved && saved.comptes) {
      USERS.comptes = saved.comptes;
      USERS.seq = saved.seq || 4;
    }
    var cu = JSON.parse(sessionStorage.getItem('sm_current_user') || 'null');
    if (cu) USERS.currentUser = cu;
  } catch(e) {}
}

function saveUsers() {
  try { localStorage.setItem('sm_users', JSON.stringify({ comptes: USERS.comptes, seq: USERS.seq })); } catch(e) {}
}

function loginUser(email, pwd) {
  var user = USERS.comptes.find(function(u){ return u.email===email && u.pwd===pwd && u.actif; });
  if (!user) return null;
  user.derniere_co = new Date().toLocaleString('fr-FR');
  USERS.currentUser = user;
  try { sessionStorage.setItem('sm_current_user', JSON.stringify(user)); } catch(e) {}
  saveUsers();
  return user;
}

function logoutUser() {
  USERS.currentUser = null;
  try { sessionStorage.removeItem('sm_current_user'); } catch(e) {}
}

function hasPermission(page) {
  if (!USERS.currentUser) return false;
  var perms = USERS.permissions[USERS.currentUser.role] || [];
  return perms.indexOf(page) !== -1;
}

function getRoleLabel(role) {
  return { gerant:'Gérant(e)', caissier:'Caissier(ère)', livreur:'Livreur' }[role] || role;
}

function getRoleBadge(role) {
  var colors = { gerant:'#007A3D', caissier:'#1d4ed8', livreur:'#b45309' };
  return '<span style="background:'+(colors[role]||'#666')+';color:#fff;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:700">'+getRoleLabel(role)+'</span>';
}

function renderUsers() {
  var tbody = document.getElementById('users-tbody');
  if (!tbody) return;
  tbody.innerHTML = USERS.comptes.map(function(u){
    var isMe = USERS.currentUser && u.id === USERS.currentUser.id;
    return '<tr>'
      + '<td><strong>'+u.nom+'</strong>'+(isMe?' <span style="color:#007A3D;font-size:11px">(vous)</span>':'')+'</td>'
      + '<td style="font-size:12px;color:#666">'+u.email+'</td>'
      + '<td>'+getRoleBadge(u.role)+'</td>'
      + '<td style="font-size:12px">'+u.sm+'</td>'
      + '<td><span class="badge '+(u.actif?'bgg':'bgr')+'">'+(u.actif?'Actif':'Inactif')+'</span></td>'
      + '<td style="font-size:11px;color:#999">'+(u.derniere_co||'Jamais')+'</td>'
      + '<td><div style="display:flex;gap:4px">'
        + (!isMe ? '<button class="btn bo bsm" onclick="editUser('+u.id+')">Modifier</button>' : '')
        + (!isMe ? '<button class="btn bd bsm" onclick="toggleUser('+u.id+')">'+(u.actif?'Désactiver':'Activer')+'</button>' : '')
      + '</div></td>'
    + '</tr>';
  }).join('');
}

function ajouterUser() {
  var nom   = document.getElementById('usr-nom').value.trim();
  var email = document.getElementById('usr-email').value.trim();
  var pwd   = document.getElementById('usr-pwd').value.trim();
  var role  = document.getElementById('usr-role').value;
  var sm    = document.getElementById('usr-sm') ? document.getElementById('usr-sm').value : 'Tous';
  if (!nom||!email||!pwd) { toast('Tous les champs obligatoires sont requis','warning'); return; }
  if (USERS.comptes.find(function(u){ return u.email===email; })) { toast('Cet email existe déjà','error'); return; }
  var newUser = { id:USERS.seq++, nom:nom, email:email, pwd:pwd, role:role, sm:sm, actif:true, derniere_co:null };
  USERS.comptes.push(newUser);
  saveUsers();
  renderUsers();
  closeM('m-user');
  toast(nom+' ajouté comme '+getRoleLabel(role),'success');
  ['usr-nom','usr-email','usr-pwd'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
}

function editUser(id) {
  var u = USERS.comptes.find(function(x){ return x.id===id; }); if(!u) return;
  document.getElementById('usr-nom').value   = u.nom;
  document.getElementById('usr-email').value = u.email;
  document.getElementById('usr-pwd').value   = u.pwd;
  document.getElementById('usr-role').value  = u.role;
  if(document.getElementById('usr-sm')) document.getElementById('usr-sm').value = u.sm;
  var btn = document.getElementById('usr-save-btn');
  if(btn){ btn.textContent='Enregistrer'; btn.onclick=function(){ saveEditUser(id); }; }
  var mh = document.querySelector('#m-user .mh h3');
  if(mh) mh.textContent='Modifier l\'utilisateur';
  openM('m-user');
}

function saveEditUser(id) {
  var u = USERS.comptes.find(function(x){ return x.id===id; }); if(!u) return;
  u.nom   = document.getElementById('usr-nom').value.trim()   || u.nom;
  u.email = document.getElementById('usr-email').value.trim() || u.email;
  u.pwd   = document.getElementById('usr-pwd').value.trim()   || u.pwd;
  u.role  = document.getElementById('usr-role').value;
  u.sm    = document.getElementById('usr-sm') ? document.getElementById('usr-sm').value : u.sm;
  saveUsers(); renderUsers(); closeM('m-user');
  toast('Utilisateur modifié','success');
  var btn=document.getElementById('usr-save-btn');
  if(btn){ btn.textContent='Ajouter'; btn.onclick=ajouterUser; }
  var mh=document.querySelector('#m-user .mh h3');
  if(mh) mh.textContent='Nouvel utilisateur';
}

function toggleUser(id) {
  var u = USERS.comptes.find(function(x){ return x.id===id; }); if(!u) return;
  u.actif = !u.actif;
  saveUsers(); renderUsers();
  toast(u.nom+' '+(u.actif?'activé':'désactivé'),'success');
}

function applyRoleRestrictions() {
  if (!USERS.currentUser) return;
  var role = USERS.currentUser.role;
  // Livreur → rediriger vers page livraisons
  if (role === 'livreur') {
    document.querySelectorAll('.nv').forEach(function(el){ el.style.display='none'; });
    goPage('livraisons-livreur');
    return;
  }
  // Caissier → cacher certains menus
  if (role === 'caissier') {
    var hidden = ['supermarches','employes','fournisseurs','rapports','parametres','utilisateurs','livraisons_admin','promotions','stats_clients'];
    document.querySelectorAll('.nv').forEach(function(el){
      var onclick = el.getAttribute('onclick') || '';
      hidden.forEach(function(p){
        if(onclick.indexOf(p)!==-1) el.style.display='none';
      });
    });
  }
  // Afficher le nom et rôle dans le header
  var userInfo = document.getElementById('header-user-info');
  if(userInfo) userInfo.innerHTML = '<span style="font-size:12px;color:#666">'+USERS.currentUser.nom+'</span> '+getRoleBadge(role);
}
