// Balance EROOM : pèse chaque page réellement chargée, garde l'historique de la visite
// (sessionStorage) et affiche poids de la page, total de la session et budget suivant.
// Chaque instruction finit par ";" (le build retire commentaires et retours à la ligne).
(function(){
var T=__SEUIL__,d=document,b=d.body,K="eroom",S=[],P=performance,R=b.dataset.r,L=+b.dataset.l,ss,n,w,p,q,t,o,c=0,m=0;
try{ss=sessionStorage;S=JSON.parse(ss[K]||"[]")}catch(x){ss={}}
d.onclick=function(e){if(e.target.closest("[data-reset]"))ss[K]="[]"};
// Retour arrière vers une page plus lourde : on sert sa version allégée.
function g(){q=S[S.length-1];t=q&&Math.min(q.l+1,__MAX__);if(q&&(q.r!=R||q.l!=L)&&L<t)return location.replace(R+"-"+t+".html"),1}
onpageshow=function(e){e.persisted&&g()};
n=P.getEntriesByType("navigation")[0]||{};
if(n.type!="reload"&&g())return;
// Poids = octets compressés du document + de ses ressources (indépendant du cache).
w=n.encodedBodySize||0;
P.getEntriesByType("resource").map(function(r){w+=r.encodedBodySize});
w=w||+b.dataset.w;
q=S[S.length-1];
if(n.type=="reload"&&q&&q.r==R&&q.l==L)S.pop();
p=S.length&&S[S.length-1].w;
o=!p||w<=p*2/3||w<=T;
S.push({r:R,l:L,w:w,o:o});
ss[K]=JSON.stringify(S);
function f(x){return(x/1e3).toFixed(2).replace(".",",")+" ko"}
S.map(function(s){c+=s.w;m=Math.max(m,s.w)});
d.getElementById(K).innerHTML="<span><small>Cette page</small><b>"+f(w)+"</b> <b class="+(o?"ok>✓":"ko>✗")+"</b> "+(!p?"1re page, référence":w<=p*2/3?"≤ 2/3 de "+f(p):"≤ seuil")+"</span><span><small>Session · "+S.length+" p.</small><b>"+f(c)+"</b></span><span><small>Suivante</small>≤ <b>"+f(Math.max(T,w*2/3))+"</b></span><i aria-hidden=true>"+S.map(function(s){return"<span"+(s.o?"":" class=ko")+" style=height:"+(2+s.w/m*22|0)+"px></span>"}).join("")+"</i>";
})();
