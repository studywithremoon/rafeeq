(function(){
  var r=0,box=document.getElementById('rvw');if(!box)return;
  var st=document.querySelectorAll('#rvw .st');
  for(var i=0;i<st.length;i++){st[i].addEventListener('click',function(){
    r=+this.getAttribute('data-v');
    for(var j=0;j<st.length;j++){st[j].classList.toggle('on',+st[j].getAttribute('data-v')<=r)}
  })}
  function stars(n){var s='';for(var i=1;i<=5;i++){s+=i<=n?'★':'☆'}return s}
  // one place to change when the Sheet endpoint goes live
  function submit(data){
    var t='رأي على الموقع: '+location.hostname+location.pathname+'\n'
      +'الاسم: '+data.name+'\n'
      +(data.business?'النشاط: '+data.business+'\n':'')
      +'التقييم: '+stars(data.rating)+' ('+data.rating+'/5)\n'
      +'الرأي: '+data.text;
    window.open('https://wa.me/201223352462?text='+encodeURIComponent(t),'_blank');
  }
  document.getElementById('rvSend').addEventListener('click',function(){
    var n=document.getElementById('rvName').value.trim();
    var b=document.getElementById('rvBiz').value.trim();
    var x=document.getElementById('rvText').value.trim();
    if(!n){document.getElementById('rvName').focus();return}
    if(!r){document.getElementById('rvStars').scrollIntoView({block:'center'});return}
    if(x.length<8){document.getElementById('rvText').focus();return}
    submit({name:n,business:b,rating:r,text:x});
  });
})();
