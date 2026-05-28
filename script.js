;(function(){
'use strict'

var AX,W,LM=26
var _root=null,_h=0,_nds=null,_sm=null,_app=null,_extL2={},_extL3={},_extL2_target={},_extL3_target={},_extL2_smooth={},_extL3_smooth={}

var L={
  dotR:{root:9,l1:8,l2:7,l3:6},
  startY:140,pad:100,gap:80,minGap:48
}
function getLayout(){W=document.documentElement.clientWidth;AX=Math.round(W/2)}

function nodeColor(r){
  var h=Math.round(260+r*120)
  if(h>360)h-=360
  return 'hsl('+h+','+Math.round(56+r*24)+'%,56%)'
}

function parse(text){
  var root={level:0,children:[],details:[]}
  var L1=root,L2=null,L3=null,lastNode=root
  text.split('\n').forEach(function(line){
    var t=line.trim()
    if(!t)return
    if(t.charAt(0)!=='#'&&lastNode){lastNode.details.push(t);return}
    var m=t.match(/^(#+)\s(.+)/)
    if(!m)return
    var h=m[1],c=m[2],d=h.length
    if(d===1){
      var n={level:1,text:c,children:[],parent:root,details:[],collapsed:false}
      root.children.push(n);L1=n;L2=null;L3=null;lastNode=n
    }else if(d===2){
      if(!L1)return
      var n={level:2,text:c,children:[],parent:L1,details:[],collapsed:false}
      L1.children.push(n);L2=n;L3=null;lastNode=n
    }else if(d===3){
      if(!L2)return
      var n={level:3,text:c,children:[],parent:L2,details:[],collapsed:false}
      L2.children.push(n);L3=n;lastNode=n
    }else if(d===4){
      if(!L3)return
      var n={level:4,text:c,children:[],parent:L3,details:[],collapsed:false}
      L3.children.push(n);lastNode=n
    }
  })
  return root
}

function flatten(root){
  var a=[],id=0
  ;(function w(n){n.id='n'+(id++);a.push(n);n.children.forEach(w)})(root)
  return a
}

function vNodes(root){
  return flatten(root).filter(function(n){return n.level>=1&&n.level<=4})
}

function coords(root){
  var nds=vNodes(root)
  nds[0].y=L.startY
  var dl=[]
  nds.forEach(function(n,i){
    if(i===0)return
    var m=n.text.match(/^(\d{4})\.(\d{2})\.(\d{2})/)
    if(m)dl.push({n:n,t:+new Date(+m[1],+m[2]-1,+m[3])})
  })
  if(dl.length<2){
    nds.forEach(function(n,i){n.y=L.startY+i*120})
    var maxY=L.startY
    nds.forEach(function(n){if(n.y>maxY)maxY=n.y})
    return maxY+L.pad
  }
  dl.sort(function(a,b){return a.t-b.t})
  var min=dl[0].t,max=dl[dl.length-1].t,rg=max-min||1
  var avail=Math.max(500,dl.length*60)
  dl.forEach(function(d){d.n.y=L.startY+L.gap+(d.t-min)/rg*avail})
  for(var i=1;i<dl.length;i++){
    var prev=dl[i-1].n.y
    if(dl[i].n.y-prev<L.minGap)dl[i].n.y=prev+L.minGap
  }
  var maxY=L.startY
  nds.forEach(function(n){if(n.y>maxY)maxY=n.y})
  return maxY+L.pad
}

function sideMap(nds){
  var m={},ci=0
  nds.forEach(function(n){
    if(n.level===2){ci++;m[n.id]=ci%2===1?-1:1}
  })
  nds.filter(function(n){return n.level===2}).forEach(function(p){
    var kids=p.children.filter(function(c){return c.level===3})
    kids.forEach(function(c){
      m[c.id]=-m[p.id]
    })
  })
  nds.filter(function(n){return n.level===3}).forEach(function(p){
    var kids=p.children.filter(function(c){return c.level===4})
    kids.forEach(function(c){
      m[c.id]=m[p.id]||(m[c.parent.id]||1)
    })
  })
  return m
}

function colors(root){
  var nds=vNodes(root)
  nds[0].color=nodeColor(0)
  var dl=[]
  nds.forEach(function(n,i){
    if(i===0)return
    var m=n.text.match(/^(\d{4})\.(\d{2})\.(\d{2})/)
    if(m)dl.push({n:n,t:+new Date(+m[1],+m[2]-1,+m[3])})
  })
  dl.sort(function(a,b){return a.t-b.t})
  var n=dl.length
  dl.forEach(function(d,i){d.n.color=nodeColor(n>1?i/(n-1):0.5)})
}

function paraX(n,sm,h){
  if(n.level===4){
    var p=n.parent,fp=h-p.y,fy=h-n.y,dxp=paraX(p,sm,h)
    var sd=sm[n.id]||(sm[p.id]||1),ext=_extL3[p.id]||100,bx=dxp+sd*ext
    var kids=p.children.filter(function(c){return c.level===4})
    var top=fp
    kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
    if(fy>=fp||top===fp)return dxp
    var t=Math.sqrt((fp-fy)/(fp-top))
    return Math.round(dxp+t*(bx-dxp))
  }
  if(n.level!==3)return AX
  var p=n.parent,ps=sm[p.id],fyP=h-p.y,fy=h-n.y,ext=_extL2[p.id]||180,bx=AX-ps*ext
  var kids=p.children.filter(function(c){return c.level===3})
  var top=fyP
  kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
  if(fy>=fyP||top===fyP)return AX
  var t=Math.sqrt((fyP-fy)/(fyP-top))
  return Math.round(AX+t*(bx-AX))
}

function computeExtents(){
  var nds=_nds,h=_h
  var l2fys=[],l3fys=[]
  nds.filter(function(n){return n.level===2}).forEach(function(p){
    if(p.children.filter(function(c){return c.level===3}).length) l2fys.push({id:p.id,fy:h-p.y})
  })
  nds.filter(function(n){return n.level===3}).forEach(function(p){
    if(p.children.filter(function(c){return c.level===4}).length) l3fys.push({id:p.id,fy:h-p.y,parent:p.parent})
  })
  _extL2={}
  if(l2fys.length){
    var min=l2fys[0].fy,max=l2fys[0].fy,mxL2=AX-LM
    l2fys.forEach(function(x){if(x.fy<min)min=x.fy;if(x.fy>max)max=x.fy})
    var rg=max-min||1
    l2fys.forEach(function(x){_extL2[x.id]=Math.min(200+(x.fy-min)/rg*300,mxL2)})
  }
  _extL3={}
  if(l3fys.length){
    var mxL3=Math.round((AX-LM)*0.92)
    nds.filter(function(n){return n.level===2}).forEach(function(p){
      var kids=p.children.filter(function(c){return c.level===3&&c.children.some(function(g){return g.level===4})})
      if(!kids.length)return
      var fyP=h-p.y,parentExt=_extL2[p.id]||180,top=fyP
      kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
      kids.forEach(function(c){
        var fy=h-c.y,t=fyP>top?Math.sqrt(Math.max(0,(fyP-fy)/(fyP-top))):0
        _extL3[c.id]=Math.min(parentExt*(1.3-0.5*t),mxL3)
      })
    })
  }
}

function renderSVG(){
  var svg=document.getElementById('svg-layer')
  svg.setAttribute('viewBox','0 0 '+W+' '+_h)
  svg.style.width=W+'px'
  svg.style.height=_h+'px'
  var nds=_nds,sm=_sm,h=_h
  var rf=h-nds[0].y
  var nc0=nodeColor(0),nc1=nodeColor(1)
  var s='<defs><linearGradient id="axg" gradientUnits="userSpaceOnUse" x1="'+AX+'" y1="'+rf+'" x2="'+AX+'" y2="30"><stop offset="0%" stop-color="'+nc0+'"/><stop offset="100%" stop-color="'+nc1+'"/></linearGradient></defs>'
  s+='<line class="axis-line" x1="'+AX+'" y1="'+rf+'" x2="'+AX+'" y2="30" stroke="url(#axg)" stroke-width="1.5"/>'

  nds.filter(function(n){return n.level===2}).forEach(function(p){
    var kids=p.children.filter(function(c){return c.level===3})
    if(!kids.length)return
    var ps=sm[p.id],fyP=h-p.y
    var ext=_extL2[p.id]||180,bx=AX-ps*ext,top=fyP,bot=fyP
    kids.forEach(function(c){var f=h-c.y;if(f<top)top=f;if(f>bot)bot=f})
    s+='<path class="branch" data-nid="'+p.id+'" d="M '+AX+' '+fyP+' Q '+((AX+bx)/2)+' '+fyP+' '+bx+' '+top+'" stroke="'+p.color+'" fill="none" opacity=".25" stroke-width="2" stroke-linecap="round"/>'
  })

  nds.filter(function(n){return n.level===3}).forEach(function(p){
    var kids=p.children.filter(function(c){return c.level===4})
    if(!kids.length)return
    var fp=h-p.y,dxp=paraX(p,sm,h),sd=sm[p.id]||1
    var ext=_extL3[p.id]||100,bx=dxp+sd*ext,top=fp,bot=fp
    kids.forEach(function(c){var f=h-c.y;if(f<top)top=f;if(f>bot)bot=f})
    s+='<path class="branch" data-nid="'+p.id+'" d="M '+dxp+' '+fp+' Q '+((dxp+bx)/2)+' '+fp+' '+bx+' '+top+'" stroke="'+p.color+'" fill="none" opacity=".25" stroke-width="2" stroke-linecap="round"/>'
  })

  var l2idx=0
  nds.forEach(function(n,i){if(n.level===2)n._ci=++l2idx})
  nds.forEach(function(n,i){
    var fy=h-n.y
    var r=n.level===1?L.dotR.root:n.level===2?L.dotR.l1:n.level===3?L.dotR.l2:L.dotR.l3
    var dx=AX
    if(n.level===2){var sd=n._ci%2===1?-1:1}
    else if(n.level===3||n.level===4){dx=paraX(n,sm,h)}
    s+='<circle class="dot-glow" data-nid="'+n.id+'" cx="'+dx+'" cy="'+fy+'" r="'+(r+6)+'" fill="'+n.color+'" opacity=".12"/>'
    s+='<circle class="dot" data-nid="'+n.id+'" cx="'+dx+'" cy="'+fy+'" r="'+r+'" fill="'+n.color+'"/>'
  })
  var nc=nodeColor(1)
  s+='<g class="now-group" style="transition:opacity .25s">'
  s+='<circle class="dot-glow" data-nid="now" cx="'+AX+'" cy="40" r="15" style="fill:'+nc+';opacity:.12"/>'
  s+='<circle class="dot" data-nid="now" cx="'+AX+'" cy="40" r="9" style="fill:'+nc+'"/>'
  s+='</g>'
  svg.innerHTML=s
}

function renderLabels(){
  var ly=document.getElementById('card-layer')
  ly.innerHTML=''
  ly.style.height=_h+'px'
  ly.style.width=W+'px'
  var nds=_nds,sm=_sm,h=_h
  var l2idx=0
  nds.forEach(function(n,i){if(n.level===2)n._ci=++l2idx})
  nds.forEach(function(n,i){
    var fy=h-n.y
    if(n.level===1){
      var p=n.text.split('·')
      var lt=p[0].trim(),rt=p.length>1?p.slice(1).join('·').trim():''
      var rw=document.createElement('div')
      rw.id='root-label-wrap'
      if(lt)rw.appendChild(lb(lt,nodeColor(0),fy,'l',1,n))
      if(rt)rw.appendChild(lb(rt,nodeColor(0),fy,'r',1,n))
      ly.appendChild(rw)
    }else if(n.level===3){
      var sd=sm[n.id],px=paraX(n,sm,h)
      var m=n.text.match(/^(\d{4}\.\d{2}\.\d{2})\s*·\s*(.+)/)
      var el=document.createElement('div')
      el.className='lb'
      el.style.top=Math.round(fy-18)+'px'
      el.style.color=n.color
      el.style.fontSize='13px'
      if(sd>0){
        el.style.left=(px+LM)+'px'
        el.style.textAlign='left'
      }else{
        el.style.right=(W-(px-LM))+'px'
        el.style.textAlign='right'
      }
      if(m){
        el.style.lineHeight='1.3'
        el.innerHTML='<div style="font-size:12px;opacity:.55">'+m[1]+'</div><div>'+m[2]+'</div>'
      }else{
        el.textContent=n.text
      }
      el.setAttribute('data-nid',n.id)
      ly.appendChild(el)
    }else if(n.level===4){
      var sd=sm[n.id],px=paraX(n,sm,h)
      var m=n.text.match(/^(\d{4}\.\d{2}\.\d{2})\s*·\s*(.+)/)
      var el=document.createElement('div')
      el.className='lb'
      el.style.top=Math.round(fy-18)+'px'
      el.style.color=n.color
      el.style.fontSize='13px'
      if(sd>0){
        el.style.left=(px+LM)+'px'
        el.style.textAlign='left'
      }else{
        el.style.right=(W-(px-LM))+'px'
        el.style.textAlign='right'
      }
      if(m){
        el.style.lineHeight='1.3'
        el.innerHTML='<div style="font-size:12px;opacity:.55">'+m[1]+'</div><div>'+m[2]+'</div>'
      }else{
        el.textContent=n.text
      }
      el.setAttribute('data-nid',n.id)
      ly.appendChild(el)
    }else{
      var sd=n._ci%2===1?'l':'r'
      var lbEl=lb(n.text,n.color,fy,sd,0,n)
      ly.appendChild(lbEl)
    }
  })
  var d=new Date()
  var ds=d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')
  var nc=nodeColor(1)
  var nowGroup=document.createElement('div')
  nowGroup.className='now-group'
  ;['right','left'].forEach(function(sd){
    var el=document.createElement('div')
    el.className='lb r'
    el.style.top='27px'
    el.style.color=nc
    if(sd==='right'){
      el.style.right=(AX+LM)+'px'
      el.style.textAlign='right'
      el.textContent=ds
    }else{
      el.style.left=(AX+LM)+'px'
      el.style.textAlign='left'
      el.textContent='Now'
    }
    nowGroup.appendChild(el)
  })
  ly.appendChild(nowGroup)
}

function lb(text,color,fy,side,big,node){
  var el=document.createElement('div')
  el.className='lb'+(big?' r':'')
  el.style.top=Math.round(fy-(big?16:17))+'px'
  el.style.color=color||'#475569'
  if(side==='l'){el.style.right=(AX+LM)+'px';el.style.textAlign='right'}
  else{el.style.left=(AX+LM)+'px';el.style.textAlign='left'}
  if(!big){
    var m=text.match(/^(\d{4}\.\d{2}\.\d{2})\s*·\s*(.+)/)
    if(m){
         el.style.lineHeight='1.3'
         el.innerHTML='<div style="font-size:13px;opacity:.55">'+m[1]+'</div><div>'+m[2]+'</div>'
      if(node)el.setAttribute('data-nid',node.id)
      return el
    }
  }
  el.textContent=text
  if(node)el.setAttribute('data-nid',node.id)
  return el
}

function toggleCollapse(nid){
  var all=flatten(_root)
  var node=null
  for(var i=0;i<all.length;i++){if(all[i].id===nid){node=all[i];break}}
  if(!node||node.level<1||node.level>3)return
  node.collapsed=!node.collapsed

  if(node.level===1){
    var ids=[];(function walk(n){n.children.forEach(function(c){ids.push(c.id);walk(c)})})(node)
    if(node.collapsed){
      var childEls=[]
      ids.forEach(function(id){
        var els=document.querySelectorAll('[data-nid="'+id+'"]')
        for(var i=0;i<els.length;i++){childEls.push(els[i])}
      })
      var ax=document.querySelector('.axis-line')
      var nows=document.querySelectorAll('.now-group')
      childEls.forEach(function(el){el.style.transition='opacity .35s,transform .35s';el.style.transform='translateY(24px)';el.style.opacity='0'})
      if(ax){ax.style.transition='opacity .35s';ax.style.opacity='0'}
      ;[].forEach.call(nows,function(el){el.style.transition='opacity .35s,transform .35s';el.style.transform='translateY(24px)';el.style.opacity='0'})
      setTimeout(function(){
        childEls.forEach(function(el){el.classList.add('root-hidden');el.style.transition='';el.style.transform='';el.style.opacity=''})
        if(ax){ax.classList.add('root-hidden');ax.style.transition='';ax.style.transform='';ax.style.opacity=''}
        ;[].forEach.call(nows,function(el){el.classList.add('root-hidden');el.style.transition='';el.style.transform='';el.style.opacity=''})
        var ob=_app.style.scrollBehavior
        _app.style.scrollBehavior='auto'
        _app.scrollTo(0,_app.scrollHeight)
        _app.style.scrollBehavior=ob
        var svg=document.getElementById('svg-layer')
        var hh=parseFloat(svg.getAttribute('viewBox').split(' ')[3])
        var cy=hh-L.startY
    var rb=svg.getBoundingClientRect()
    var off=Math.round((window.innerHeight/2)-(rb.top+cy))
        var tr='translateY('+off+'px) scale(1.6)'
        document.querySelectorAll('.dot[data-nid="'+node.id+'"],.dot-glow[data-nid="'+node.id+'"]').forEach(function(el){
          el.style.transformOrigin=AX+'px '+cy+'px';el.style.transform=tr
        })
        var lw=document.getElementById('root-label-wrap')
        if(lw){lw.style.transformOrigin=AX+'px '+cy+'px';lw.style.transform=tr}
      },350)
    }else{
      document.querySelectorAll('.dot[data-nid="'+node.id+'"],.dot-glow[data-nid="'+node.id+'"]').forEach(function(el){el.style.transform=''})
      var lw=document.getElementById('root-label-wrap')
      if(lw){lw.style.transform=''}
      setTimeout(function(){
        var hidden=document.querySelectorAll('.root-hidden')
        hidden.forEach(function(el){
          if(el.classList.contains('axis-line')){el.style.transition='opacity .35s'}
          else{el.style.transition='opacity .35s,transform .35s';el.style.transform='translateY(24px)'}
        })
        void document.body.offsetHeight
        hidden.forEach(function(el){el.classList.remove('root-hidden');el.style.transform='';el.style.opacity=''})
        setTimeout(function(){hidden.forEach(function(el){el.style.transition=''})},400)
      },300)
    }
    return
  }

  reflow()
}

function compact(){
  var all=flatten(_root)
  var visible=all.filter(function(n){
    if(n.level===0)return false
    if(n.level<=1)return true
    var p=n.parent
    while(p.level>=1){if(p.collapsed)return false;p=p.parent}
    return true
  })
  if(visible.length)visible[0].y=L.startY
  var dl=[]
  visible.forEach(function(n,i){
    if(i===0)return
    var m=n.text.match(/^(\d{4})\.(\d{2})\.(\d{2})/)
    if(m)dl.push({n:n,t:+new Date(+m[1],+m[2]-1,+m[3])})
  })
  if(dl.length>=2){
    dl.sort(function(a,b){return a.t-b.t})
    var minT=dl[0].t,maxT=dl[dl.length-1].t,rg=maxT-minT||1
    var avail=Math.max(500,visible.length*60)
    dl.forEach(function(d){d.n.y=L.startY+L.gap+(d.t-minT)/rg*avail})
    for(var i=1;i<dl.length;i++){
      if(dl[i].n.y-dl[i-1].n.y<L.minGap)dl[i].n.y=dl[i-1].n.y+L.minGap
    }
  }else{
    visible.forEach(function(n,i){if(i>0)n.y=L.startY+i*120})
  }
  all.forEach(function(n){
    if(n.level<=1)return
    var p=n.parent,hid=false
    while(p.level>=1){if(p.collapsed){hid=true;break}p=p.parent}
    if(hid)n.y=n.parent.y-20
  })
  var maxY=0
  all.forEach(function(n){if(n.level>0&&n.y>maxY)maxY=n.y})
  return maxY+L.pad
}

function reflow(){
  getLayout()
  _h=compact()
  _nds=vNodes(_root)
  _sm=sideMap(_nds)
  computeExtents()
  renderSVG()
  renderLabels()
  syncCollapse()
}

function syncCollapse(){
  var all=flatten(_root)
  all.forEach(function(n){
    if(!n.collapsed)return
    if(n.level===1){
      var ids=[];(function w(n){n.children.forEach(function(c){ids.push(c.id);w(c)})})(n)
      ids.forEach(function(id){document.querySelectorAll('[data-nid="'+id+'"]').forEach(function(el){el.classList.add('root-hidden')})})
      var ax=document.querySelector('.axis-line');if(ax)ax.classList.add('root-hidden')
      document.querySelectorAll('.now-group').forEach(function(el){el.classList.add('root-hidden')})
    }else if(n.level===2){
      var ids=[];(function w(n){n.children.forEach(function(c){ids.push(c.id);w(c)})})(n)
      ids.forEach(function(id){document.querySelectorAll('[data-nid="'+id+'"]').forEach(function(el){el.classList.add('level2-hidden')})})
      var br=document.querySelector('.branch[data-nid="'+n.id+'"]');if(br)br.classList.add('level2-hidden')
    }else if(n.level===3){
      var ids=[];(function w(n){n.children.forEach(function(c){ids.push(c.id);w(c)})})(n)
      ids.forEach(function(id){document.querySelectorAll('[data-nid="'+id+'"]').forEach(function(el){el.classList.add('node-hidden')})})
      var br=document.querySelector('.branch[data-nid="'+n.id+'"]');if(br)br.classList.add('node-hidden')
    }
  })
}

function setBtnText(action,collapsed){
  var btn=document.querySelector('.tb-btn[data-action="'+action+'"]')
  if(!btn)return
  btn.classList.toggle('on',collapsed)
  var m={'toggle-all':collapsed?'展开全部':'收起全部','toggle-l2':collapsed?'展开主线':'收起主线','toggle-l3':collapsed?'展开分支':'收起分支'}
  if(m[action])btn.textContent=m[action]
}

function batchToggle(level, force){
  var all=flatten(_root)
  var anyCollapsed=false
  all.forEach(function(n){if(n.level===level&&n.collapsed)anyCollapsed=true})
  var toColl=force!==undefined?force:!anyCollapsed
  all.forEach(function(n){if(n.level===level)n.collapsed=toColl})
  setBtnText('toggle-l'+level, toColl)
  if(all[1]&&all[1].collapsed)return
  reflow()
}

function batchToggleAll(){
  var all=flatten(_root)
  var anyCollapsed=false
  all.forEach(function(n){if(n.level>=1&&n.level<=3&&n.collapsed)anyCollapsed=true})
  var toColl=!anyCollapsed,root=_root.children[0]
  all.forEach(function(n){if(n.level===2||n.level===3)n.collapsed=toColl})
  if(toColl){
    reflow()
    root.collapsed=true
    var ids=[];(function w(n){n.children.forEach(function(c){ids.push(c.id);w(c)})})(root)
    ids.forEach(function(id){document.querySelectorAll('[data-nid="'+id+'"]').forEach(function(el){el.classList.add('root-hidden')})})
    document.querySelector('.axis-line').classList.add('root-hidden')
    document.querySelectorAll('.now-group').forEach(function(el){el.classList.add('root-hidden')})
    var ob=_app.style.scrollBehavior
    _app.style.scrollBehavior='auto'
    _app.scrollTo(0,_app.scrollHeight)
    _app.style.scrollBehavior=ob
    var svg=document.getElementById('svg-layer')
    var hh=parseFloat(svg.getAttribute('viewBox').split(' ')[3])
    var cy=hh-L.startY
    var rt=svg.getBoundingClientRect()
    var off=Math.round((window.innerHeight/2)-(rt.top+cy))
    var tr='translateY('+off+'px) scale(1.6)'
    document.querySelectorAll('.dot[data-nid="'+root.id+'"],.dot-glow[data-nid="'+root.id+'"]').forEach(function(el){
      el.style.transformOrigin=AX+'px '+cy+'px';el.style.transform=tr
    })
    var lw=document.getElementById('root-label-wrap')
    if(lw){lw.style.transformOrigin=AX+'px '+cy+'px';lw.style.transform=tr}
  }else{
    root.collapsed=false
    document.querySelectorAll('.dot[data-nid="'+root.id+'"],.dot-glow[data-nid="'+root.id+'"]').forEach(function(el){el.style.transform=''})
    var lw=document.getElementById('root-label-wrap')
    if(lw){lw.style.transform=''}
    setTimeout(function(){
      reflow()
      setBtnText('toggle-all', false)
    },300)
    return
  }
  setBtnText('toggle-all', toColl)
}

function updateViewport(){
  var nds=_nds,sm=_sm,h=_h
  if(nds[0]&&nds[0].collapsed)return
  var sy=_app.scrollTop,vh=window.innerHeight,vm=600

  // 计算可见节点的目标开口
  var l2fys=[],l3fys=[]
  nds.forEach(function(n){
    if(n.level===2&&n.children.some(function(c){return c.level===3})){
      var fy=h-n.y
      if(fy>=sy-vm&&fy<=sy+vh+vm)l2fys.push({id:n.id,fy:fy})
    }
    if(n.level===3&&n.children.some(function(c){return c.level===4})){
      var fy=h-n.y
      if(fy>=sy-vm&&fy<=sy+vh+vm)l3fys.push({id:n.id,fy:fy,parent:n.parent})
    }
  })
  var exL2_target={}
  if(l2fys.length){
    var min=l2fys[0].fy,max=l2fys[0].fy,lmL2=AX-LM
    l2fys.forEach(function(x){if(x.fy<min)min=x.fy;if(x.fy>max)max=x.fy})
    var r=(max-min)||1
    l2fys.forEach(function(x){exL2_target[x.id]=Math.min(200+(x.fy-min)/r*300,lmL2)})
  }
  var exL3_target={}
  if(l3fys.length){
    var mxL3=Math.round((AX-LM)*0.92)
    nds.filter(function(n){return n.level===2}).forEach(function(p){
      var kids=p.children.filter(function(c){return c.level===3&&c.children.some(function(g){return g.level===4})})
      if(!kids.length)return
      var fyP=h-p.y,parentExt=exL2_target[p.id]||_extL2[p.id]||180,top=fyP
      kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
      kids.forEach(function(c){
        var fy=h-c.y,t=fyP>top?Math.sqrt(Math.max(0,(fyP-fy)/(fyP-top))):0
        exL3_target[c.id]=Math.min(parentExt*(1.3-0.5*t),mxL3)
      })
    })
  }

  // 平滑过渡到目标值
  Object.keys(exL2_target).forEach(function(id){
    if(!_extL2_smooth[id]) _extL2_smooth[id]=_extL2[id]||180
    _extL2_smooth[id] += (exL2_target[id]-_extL2_smooth[id])*0.2
  })
  Object.keys(exL3_target).forEach(function(id){
    if(!_extL3_smooth[id]) _extL3_smooth[id]=_extL3[id]||100
    _extL3_smooth[id] += (exL3_target[id]-_extL3_smooth[id])*0.2
  })

  // 更新全局开口值（用于渲染）
  Object.keys(exL2_target).forEach(function(id){_extL2[id]=_extL2_smooth[id]})
  Object.keys(exL3_target).forEach(function(id){_extL3[id]=_extL3_smooth[id]})

  // 渲染可见节点
  nds.forEach(function(n){
    if(n.level===2){
      var kids=n.children.filter(function(c){return c.level===3})
      if(!kids.length)return
      var ps=sm[n.id],fyP=h-n.y,ext=_extL2[n.id]||180,bx=AX-ps*ext,top=fyP
      kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
      var br=document.querySelector('.branch[data-nid="'+n.id+'"]')
      if(br)br.setAttribute('d','M '+AX+' '+fyP+' Q '+((AX+bx)/2)+' '+fyP+' '+bx+' '+top)
    }
    if(n.level===3){
      var kids=n.children.filter(function(c){return c.level===4})
      if(!kids.length)return
      var fp=h-n.y,dxp=paraX(n,sm,h),sd=sm[n.id]||1,ext=_extL3[n.id]||100,bx=dxp+sd*ext,top=fp
      kids.forEach(function(c){var f=h-c.y;if(f<top)top=f})
      var br=document.querySelector('.branch[data-nid="'+n.id+'"]')
      if(br)br.setAttribute('d','M '+dxp+' '+fp+' Q '+((dxp+bx)/2)+' '+fp+' '+bx+' '+top)
    }
  })

  nds.forEach(function(n){
    if(n.level<2)return
    var fy=h-n.y,dx=AX
    if(n.level===3||n.level===4)dx=paraX(n,sm,h)
    var x=dx.toString()
    document.querySelectorAll('circle[data-nid="'+n.id+'"]').forEach(function(el){el.setAttribute('cx',x)})
    if(n.level===3||n.level===4){
      var sd=sm[n.id],el=document.querySelector('.lb[data-nid="'+n.id+'"]')
      if(el){
        if(sd>0){el.style.left=(dx+LM)+'px';el.style.right=''}
        else{el.style.right=(W-(dx-LM))+'px';el.style.left=''}
      }
    }
  })
}

function scrollHL(){
  var tk=false,rt=null
  _app.addEventListener('scroll',function(){
    if(tk)return
    tk=true
    requestAnimationFrame(function(){
      var els=document.querySelectorAll('.lb')
      if(els.length){
        var vh=window.innerHeight,mid=Math.round(vh/2)
        els.forEach(function(el){
          if(el.classList.contains('root-hidden')||el.classList.contains('level2-hidden')||el.classList.contains('node-hidden'))return
          if(el.closest('#root-label-wrap'))return
          var r=el.getBoundingClientRect(),cm=r.top+r.height/2
          el.style.opacity=cm<mid?mid-cm>vh*0.5?'0.15':'1':cm-mid>vh*0.35?'0.15':'1'
        })
      }
      tk=false
    })
    if(rt)clearTimeout(rt)
    rt=setTimeout(updateViewport,120)
  })
}

function parseConfig(text){
  var cfg={autoExpand:'root',expandDelay:1500}
  text.split('\n').forEach(function(line){
    var t=line.trim()
    var m=t.match(/^@config\s+(\S+)\s*=\s*(\S+)/)
    if(!m)return
    var key=m[1],val=m[2]
    if(key==='autoExpand'){
      if(['root','l2','l3','all','off'].indexOf(val)>=0)cfg.autoExpand=val
    }else if(key==='expandDelay'){
      var n=parseInt(val,10);if(!isNaN(n)&&n>0)cfg.expandDelay=n
    }
  })
  return cfg
}

async function loadText(){
  var ld=document.getElementById('loading')
  try{
    var urls=['timevein.md','timevein-example.md']
    for(var i=0;i<urls.length;i++){
      var r=await fetch(urls[i]+'?_t='+Date.now())
      if(r.ok)return await r.text()
      if(i<urls.length-1&&r.status!==404)throw new Error('HTTP '+r.status)
    }
    throw new Error('找不到 '+urls.join(' 或 '))
  }catch(e){
    if(window.location.protocol==='file:'){
      ld.innerHTML='无法直接加载数据文件<div class="hint">请使用静态服务器运行：<br><br><code>python -m http.server 8080</code><br><br>然后浏览器访问 <code>http://localhost:8080</code></div>'
    }else{
      ld.innerHTML='加载失败：'+e.message
    }
    throw e
  }
}

async function init(){
  try{
    var txt=await loadText()
    if(!txt.trim())throw new Error('data.md 为空')
    var cfg=parseConfig(txt)
    txt=txt.split('\n').filter(function(l){return !l.trim().match(/^@config\s+\S+\s*=/)}).join('\n')
    _root=parse(txt)
    _h=coords(_root)
    _nds=vNodes(_root)
    _sm=sideMap(_nds)
    computeExtents()
    colors(_root)
    if(cfg.autoExpand==='all'||cfg.autoExpand==='l3'){
      _nds.forEach(function(n){if(n.level>=2)n.collapsed=false})
    }else if(cfg.autoExpand==='l2'){
      _nds.forEach(function(n){if(n.level===2)n.collapsed=false;else if(n.level>=3)n.collapsed=true})
    }else{
      _nds.forEach(function(n){if(n.level>=2)n.collapsed=true})
    }
    getLayout()
    var _st=document.createElement('style')
    _st.id='no-transition'
    _st.textContent='.dot,.dot-glow,.branch,.axis-line,.now-group{transition:none!important}'
    document.head.appendChild(_st)
    reflow()
    var root=_root.children[0]
    _app=document.getElementById('app')
    if(cfg.autoExpand!=='all'){
      root.collapsed=true
      ;(function w(n){n.children.forEach(function(c){document.querySelectorAll('[data-nid="'+c.id+'"]').forEach(function(el){el.classList.add('root-hidden')});w(c)})})(root)
      var ax=document.querySelector('.axis-line');if(ax)ax.classList.add('root-hidden')
      document.querySelectorAll('.now-group').forEach(function(el){el.classList.add('root-hidden')})
      var nsb=_app.style.scrollBehavior
      _app.style.scrollBehavior='auto'
      _app.scrollTo(0,_app.scrollHeight)
      _app.style.scrollBehavior=nsb
      var svg=document.getElementById('svg-layer')
      var hh=parseFloat(svg.getAttribute('viewBox').split(' ')[3])
      var cy=hh-L.startY
      var rb=svg.getBoundingClientRect()
      var off=Math.round((window.innerHeight/2)-(rb.top+cy))
      var tr='translateY('+off+'px) scale(1.6)'
      document.querySelectorAll('.dot[data-nid="'+root.id+'"],.dot-glow[data-nid="'+root.id+'"]').forEach(function(el){
        el.style.transformOrigin=AX+'px '+cy+'px';el.style.transform=tr
      })
      var lw=document.getElementById('root-label-wrap')
      if(lw){lw.style.transformOrigin=AX+'px '+cy+'px';lw.style.transform=tr}
      document.querySelectorAll('.dot[data-nid="'+root.id+'"],.dot-glow[data-nid="'+root.id+'"]').forEach(function(el){el.style.transition='none'})
      if(lw){lw.style.transition='none'}
      document.getElementById('no-transition').remove()
      requestAnimationFrame(function(){
        document.querySelectorAll('.dot[data-nid="'+root.id+'"],.dot-glow[data-nid="'+root.id+'"]').forEach(function(el){el.style.transition=''})
        if(lw){lw.style.transition=''}
      })
      document.getElementById('loading').classList.add('hide')
      var l2c=_nds.filter(function(n){return n.level===2}).every(function(n){return n.collapsed})
      var l3c=_nds.filter(function(n){return n.level===3}).every(function(n){return n.collapsed})
      setBtnText('toggle-all',true)
      setBtnText('toggle-l2',l2c)
      setBtnText('toggle-l3',l3c)
    }else{
      document.getElementById('no-transition').remove()
      document.getElementById('loading').classList.add('hide')
      setBtnText('toggle-all',false)
      setBtnText('toggle-l2',false)
      setBtnText('toggle-l3',false)
    }
    scrollHL()
    var tip=document.createElement('div')
    tip.id='tooltip';document.body.appendChild(tip)
    function findNode(id){var all=flatten(_root);for(var i=0;i<all.length;i++){if(all[i].id===id)return all[i]}return null}
    function mdToHtml(str){
      str=str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      if(/^&gt;\s/.test(str)) str='<blockquote>'+str.replace(/^&gt;\s+/,'')+'</blockquote>'
      str=str.replace(/\[([^\]]+)\]\(([^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')
      str=str.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
      str=str.replace(/\*(.+?)\*/g,'<em>$1</em>')
      str=str.replace(/`(.+?)`/g,'<code>$1</code>')
      return str
    }
    var _nowTimer=null
    function showNowTime(){
      tip.style.setProperty('--accent',nodeColor(1))
      var d=new Date()
      var ds=d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')
      var ts=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0')
      var wd=['周日','周一','周二','周三','周四','周五','周六'][d.getDay()]
      tip.innerHTML='<div style="display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin-bottom:4px"><div class="tip-date" style="margin:0">'+ds+'</div><div style="font-size:12px;opacity:.5">'+wd+'</div></div><div class="tip-title" style="font-size:28px;letter-spacing:2px;font-variant-numeric:tabular-nums;text-align:center">'+ts+'</div>'
    }
    function nodeInfo(nid){
      if(nid==='now'){
        if(_nowTimer)clearInterval(_nowTimer)
        showNowTime()
        _nowTimer=setInterval(showNowTime,1000)
        return
      }
      if(_nowTimer){clearInterval(_nowTimer);_nowTimer=null}
      var n=findNode(nid)
      if(!n){tip.classList.remove('show');return}
      tip.style.setProperty('--accent',n.color||'hsl(260,56%,56%)')
      var m=n.text.match(/^(\d{4}\.\d{2}\.\d{2})\s*·\s*(.+)/)
      var hasKids=n.children.length>0
      var html='<div style="display:flex;gap:10px;align-items:flex-start">'
      html+='<div style="flex:1;min-width:0">'
      if(m)html+='<div class="tip-date">'+m[1]+'</div><div class="tip-title">'+mdToHtml(m[2])+'</div>'
      else html+='<div class="tip-title">'+mdToHtml(n.text)+'</div>'
      html+='</div>'
      if(hasKids)html+='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:1px;opacity:.35"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>'
      html+='</div>'
      if(n.details.length)html+='<div class="tip-detail">'+n.details.map(function(d){return mdToHtml(d)}).join('<br>')+'</div>'
      tip.innerHTML=html
    }
    var _tipTimer=null
    function hideTip(){if(_tipTimer){clearTimeout(_tipTimer);_tipTimer=null}if(_nowTimer){clearInterval(_nowTimer);_nowTimer=null}tip.classList.remove('show')}
    function hideTipLater(){if(_tipTimer)clearTimeout(_tipTimer);_tipTimer=setTimeout(function(){tip.classList.remove('show');if(_nowTimer){clearInterval(_nowTimer);_nowTimer=null};_tipTimer=null},400)}
    function cancelHide(){if(_tipTimer){clearTimeout(_tipTimer);_tipTimer=null}}
    tip.addEventListener('mouseenter',cancelHide)
    tip.addEventListener('mouseleave',function(e){
      if(e.relatedTarget&&(e.relatedTarget.classList.contains('dot')||e.relatedTarget.classList.contains('dot-glow')))return
      hideTipLater()
    })
    document.getElementById('svg-layer').addEventListener('mouseover',function(e){
      var t=e.target
      if(!t.classList.contains('dot')&&!t.classList.contains('dot-glow'))return
      cancelHide()
      nodeInfo(t.getAttribute('data-nid'))
      var r=t.getBoundingClientRect(),cw=tip.offsetWidth,ch=tip.offsetHeight
      var left=r.right+12,top=r.top-r.height/2-ch/2
      if(left+cw>window.innerWidth-8)left=r.left-cw-12
      if(top<8)top=8
      if(top+ch>window.innerHeight-8)top=window.innerHeight-ch-8
      tip.style.left=left+'px';tip.style.top=top+'px'
      tip.classList.add('show')
    })
    document.getElementById('svg-layer').addEventListener('mouseout',function(e){
      if(e.target.classList.contains('dot')||e.target.classList.contains('dot-glow'))hideTipLater()
    })
    document.getElementById('svg-layer').addEventListener('click',function(e){
      var t=e.target
      if(t.classList.contains('dot')||t.classList.contains('dot-glow')){
        hideTip()
        toggleCollapse(t.getAttribute('data-nid'))
      }
    })
    document.getElementById('toolbar').addEventListener('click',function(e){
      var btn=e.target.closest('.tb-btn')
      if(!btn)return
      var act=btn.getAttribute('data-action')
      if(act==='toggle-all')batchToggleAll()
      else if(act==='toggle-l2')batchToggle(2)
      else if(act==='toggle-l3')batchToggle(3)
    })
    var rt=null
    window.addEventListener('resize',function(){if(rt)clearTimeout(rt);rt=setTimeout(function(){if(!_nds[0]||!_nds[0].collapsed)reflow()},200)})
    if(cfg.autoExpand!=='off'&&cfg.autoExpand!=='all'){
      setTimeout(function(){toggleCollapse(root.id)},cfg.expandDelay)
    }
  }catch(e){
    if(window.location.protocol!=='file:')console.error(e)
  }
}

document.addEventListener('DOMContentLoaded',init)

})()
