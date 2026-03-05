// ═══════════════════════════════════════════════════════
//  SuperMarché CM — promotions.js
//  Promotions, codes promo, réductions
// ═══════════════════════════════════════════════════════

var PROMOS = {
  liste: [
    { id:1, code:'BIENVENUE10', type:'pourcentage', valeur:10, min_achat:0, max_uses:100, uses:12, actif:true, expire:'2025-12-31', desc:'10% de réduction pour les nouveaux clients' },
    { id:2, code:'NOEL2025',   type:'montant',      valeur:2000, min_achat:20000, max_uses:50, uses:5, actif:true, expire:'2025-12-25', desc:'2000 FCFA offerts dès 20 000 FCFA d\'achat' },
    { id:3, code:'LIVGRATUITE',type:'livraison',    valeur:100,  min_achat:15000, max_uses:200, uses:43, actif:true, expire:'2025-06-30', desc:'Livraison gratuite dès 15 000 FCFA' },
  ],
  seq: 4
};

function initPromos() {
  try {
    var saved = JSON.parse(localStorage.getItem('sm_promos') || 'null');
    if (saved) { PROMOS.liste = saved.liste; PROMOS.seq = saved.seq || 4; }
  } catch(e) {}
}

function savePromos() {
  try { localStorage.setItem('sm_promos', JSON.stringify(PROMOS)); } catch(e) {}
}

function validerCodePromo(code, montantPanier) {
  var promo = PROMOS.liste.find(function(p){ return p.code === code.toUpperCase() && p.actif; });
  if (!promo) return { ok:false, msg:'Code promo invalide ou expiré' };
  if (promo.uses >= promo.max_uses) return { ok:false, msg:'Ce code a atteint sa limite d\'utilisation' };
  if (montantPanier < promo.min_achat) return { ok:false, msg:'Achat minimum requis : '+fmt(promo.min_achat) };
  var expire = new Date(promo.expire);
  if (expire < new Date()) return { ok:false, msg:'Ce code promo a expiré' };
  var reduction = 0;
  if (promo.type === 'pourcentage') reduction = Math.round(montantPanier * promo.valeur / 100);
  if (promo.type === 'montant') reduction = promo.valeur;
  if (promo.type === 'livraison') reduction = 0; // géré séparément
  return { ok:true, promo:promo, reduction:reduction, type:promo.type, msg:'Code appliqué : '+promo.desc };
}

function utiliserPromo(code) {
  var promo = PROMOS.liste.find(function(p){ return p.code===code; });
  if (promo) { promo.uses++; savePromos(); }
}

function renderPromos() {
  var tbody = document.getElementById('promos-tbody');
  if (!tbody) return;
  tbody.innerHTML = PROMOS.liste.map(function(p){
    var typeLabel = { pourcentage:'-'+p.valeur+'%', montant:'-'+fmt(p.valeur), livraison:'Livraison gratuite' }[p.type];
    var expire = new Date(p.expire);
    var expired = expire < new Date();
    return '<tr>'
      + '<td><strong style="font-family:monospace;font-size:14px;color:#007A3D">'+p.code+'</strong></td>'
      + '<td>'+p.desc+'</td>'
      + '<td><span style="background:#e8f5ef;color:#007A3D;padding:2px 8px;border-radius:20px;font-weight:700;font-size:12px">'+typeLabel+'</span></td>'
      + '<td style="font-size:12px">'+(p.min_achat>0?'Dès '+fmt(p.min_achat):'Sans minimum')+'</td>'
      + '<td style="font-size:12px">'+p.uses+' / '+p.max_uses+'</td>'
      + '<td style="font-size:12px;color:'+(expired?'#ef4444':'#666')+'">'+p.expire+(expired?' (expiré)':'')+'</td>'
      + '<td><span class="badge '+(p.actif&&!expired?'bgg':'bgr')+'">'+(p.actif&&!expired?'Actif':'Inactif')+'</span></td>'
      + '<td><div style="display:flex;gap:4px">'
        + '<button class="btn bo bsm" onclick="togglePromo('+p.id+')">'+(p.actif?'Désactiver':'Activer')+'</button>'
        + '<button class="btn bd bsm" onclick="supprimerPromo('+p.id+')">Suppr.</button>'
      + '</div></td>'
    + '</tr>';
  }).join('');

  // Stats
  var actifs = PROMOS.liste.filter(function(p){ return p.actif && new Date(p.expire)>=new Date(); }).length;
  var totalUses = PROMOS.liste.reduce(function(s,p){ return s+p.uses; },0);
  var nb = document.getElementById('promo-nb-actifs'); if(nb) nb.textContent = actifs;
  var tu = document.getElementById('promo-total-uses'); if(tu) tu.textContent = totalUses;
}

function ajouterPromo() {
  var code    = document.getElementById('promo-code').value.trim().toUpperCase();
  var desc    = document.getElementById('promo-desc').value.trim();
  var type    = document.getElementById('promo-type').value;
  var valeur  = parseInt(document.getElementById('promo-valeur').value) || 0;
  var min     = parseInt(document.getElementById('promo-min').value) || 0;
  var maxu    = parseInt(document.getElementById('promo-max').value) || 100;
  var expire  = document.getElementById('promo-expire').value;
  if (!code||!desc||!valeur||!expire) { toast('Remplissez tous les champs','warning'); return; }
  if (PROMOS.liste.find(function(p){ return p.code===code; })) { toast('Ce code existe déjà','error'); return; }
  PROMOS.liste.push({ id:PROMOS.seq++, code:code, type:type, valeur:valeur, min_achat:min, max_uses:maxu, uses:0, actif:true, expire:expire, desc:desc });
  savePromos(); renderPromos(); closeM('m-promo');
  toast('Code promo "'+code+'" créé !','success');
  ['promo-code','promo-desc','promo-valeur','promo-min','promo-max','promo-expire'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
}

function togglePromo(id) {
  var p = PROMOS.liste.find(function(x){ return x.id===id; }); if(!p) return;
  p.actif = !p.actif; savePromos(); renderPromos();
  toast('Promo '+(p.actif?'activée':'désactivée'),'success');
}

function supprimerPromo(id) {
  if(!confirm('Supprimer ce code promo ?')) return;
  PROMOS.liste = PROMOS.liste.filter(function(p){ return p.id!==id; });
  savePromos(); renderPromos();
  toast('Code promo supprimé','error');
}

// Fonction fmt si pas encore définie
function fmt(n) { return (n||0).toLocaleString('fr-FR') + ' FCFA'; }
