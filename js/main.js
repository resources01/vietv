/* Lấy mã video từ link YouTube (watch?v=, youtu.be/, embed/, shorts/) hoặc mã 11 ký tự */
function youtubeId(v){
  v=(v||"").trim();
  if(!v)return "";
  const m=v.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m?m[1]:(/^[\w-]{11}$/.test(v)?v:"");
}

/* Gắn thumbnail YouTube vào thẻ <img>. Thử ảnh lớn trước, không có thì dùng ảnh nhỏ hơn,
   cuối cùng không được thì giữ lại hình cũ trong HTML */
function ytThumb(id,img){
  const fallback=img.getAttribute("src");
  const sizes=["maxresdefault","hqdefault"];
  let i=0;
  img.onerror=()=>{
    i++;
    if(i<sizes.length){img.src=`https://img.youtube.com/vi/${id}/${sizes[i]}.jpg`;}
    else{img.onerror=null;img.src=fallback;}
  };
  img.src=`https://img.youtube.com/vi/${id}/${sizes[0]}.jpg`;
}

/* Lấy tiêu đề video YouTube (oEmbed, không cần API key). Cần internet. */
const _ytTitles={};
function ytTitle(id){
  if(_ytTitles[id])return _ytTitles[id];
  const u=encodeURIComponent("https://www.youtube.com/watch?v="+id);
  const eps=[`https://www.youtube.com/oembed?format=json&url=${u}`,`https://noembed.com/embed?url=${u}`];
  return _ytTitles[id]=(async()=>{
    for(const ep of eps){
      try{const r=await fetch(ep);if(!r.ok)continue;const j=await r.json();if(j.title)return j.title;}catch(e){}
    }
    return "";
  })();
}

/* Mọi thẻ có data-youtube (khung video .player, thumbnail .thumb, mục .rank, .news) tự lấy
   thumbnail + tiêu đề từ YouTube. Ngày và danh mục (.meta) giữ nguyên như trong HTML.
   Tiêu đề được thay vào phần tử .thumb-title, .yt-title hoặc .player-cap h1 nằm trong thẻ đó. */
document.querySelectorAll("[data-youtube]").forEach(el=>{
  const id=youtubeId(el.dataset.youtube);
  if(!id)return;
  const img=el.querySelector("img");
  if(img)ytThumb(id,img);
  ytTitle(id).then(t=>{
    if(!t)return;
    el.querySelectorAll(".thumb-title,.yt-title,.player-cap h1").forEach(n=>n.textContent=t);
    if(img)img.alt=t;
    el.dataset.title=t;
    /* Trang Detail: cập nhật tiêu đề lớn và tiêu đề tab theo YouTube */
    if(el.matches("div.player")){document.querySelectorAll(".yt-page-title").forEach(n=>n.textContent=t);document.title=t+" | VieTV";}
  });
});

/* Nút phát video: chỉ áp dụng cho khung dạng <div> (trang Detail / trang danh mục).
   Dùng ủy quyền sự kiện để nút vẫn chạy sau khi khung video được đổi sang video khác. */
document.querySelectorAll("div.player").forEach(pl=>{
  pl.addEventListener("click",e=>{
    if(!e.target.closest(".btn-play"))return;
    const id=youtubeId(pl.dataset.youtube);
    pl.classList.add("playing");
    pl.innerHTML=id
      ?`<iframe src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen title="${pl.dataset.title||""}"></iframe>`
      :`<div class="d-grid h-100 text-white text-center p-4" style="place-items:center">Chưa có link YouTube. Dán link vào thuộc tính <b>data-youtube</b> của khung video trong file HTML.</div>`;
  });
});

/* Trang danh mục: bấm tiêu đề bên phải -> video đó nhảy lên khung video chính (bấm ▶ để phát).
   Video đang ở khung chính xuống thế chỗ dòng vừa bấm, nên không video nào bị mất. */
(function(){
  const pl=document.querySelector("article div.player[data-page]");
  if(!pl)return;
  let h1=document.querySelector(".yt-page-title");const body=document.getElementById("hl-body");
  const tagCat=(pl.querySelector(".tag")||{}).textContent||"";
  pl.dataset.cat=pl.dataset.cat||tagCat;
  document.querySelectorAll(".news[data-swap]").forEach(item=>{
    item.addEventListener("click",e=>{
      e.preventDefault();
      const t=item.querySelector(".yt-title");
      const next={page:item.dataset.page,yt:item.dataset.youtube,poster:item.dataset.poster,title:t.textContent,cat:item.dataset.cat||pl.dataset.cat};
      const cur={page:pl.dataset.page,yt:pl.dataset.youtube,poster:pl.dataset.poster,title:h1.textContent,cat:pl.dataset.cat};
      /* video đang xem xuống dòng bên phải */
      item.href=cur.page;item.dataset.cat=cur.cat;const ic=item.querySelector(".news-cat");if(ic)ic.textContent=cur.cat;item.dataset.page=cur.page;item.dataset.youtube=cur.yt;item.dataset.poster=cur.poster;t.textContent=cur.title;
      const nim=item.querySelector("img");
      if(nim){nim.src=cur.poster;const nid=youtubeId(cur.yt);if(nid)ytThumb(nid,nim);}
      /* video được chọn lên khung chính */
      pl.className="player";
      pl.dataset.cat=next.cat;pl.dataset.page=next.page;pl.dataset.youtube=next.yt;pl.dataset.poster=next.poster;pl.dataset.title=next.title;
      pl.innerHTML=`<img class="poster" src="${next.poster}" alt="${next.title}">${next.cat?`<div class="player-cap"><span class="tag">${next.cat}</span><h1 class="yt-page-title"></h1></div>`:""}<button class="btn-play" aria-label="Phát video">▶</button>`;
      h1=pl.querySelector(".yt-page-title")||h1;
      const id=youtubeId(next.yt);
      if(id)ytThumb(id,pl.querySelector("img"));
      h1.textContent=next.title;
      document.title=next.title+" | VieTV";
      const tpl=document.querySelector(`template[data-for="${next.page}"]`);
      if(tpl&&body)body.innerHTML=tpl.innerHTML;
      pl.scrollIntoView({behavior:"smooth",block:"nearest"});
    });
  });
})();


/* Slider 6 Shows: hiện 3, tự trượt mỗi 4 giây, chạy chậm dần đều (easing ở css .show-track), lặp vô hạn */
(function(){
  const sl=document.querySelector(".show-slider");
  if(!sl)return;
  const tr=sl.querySelector(".show-track"),total=tr.children.length;
  [...tr.children].slice(0,3).forEach(i=>tr.appendChild(i.cloneNode(true)));
  let idx=0,busy=false,timer,fb;
  const GAP=16,step=()=>tr.children[0].offsetWidth+GAP;
  const go=(n,anim)=>{tr.classList.toggle("no-anim",!anim);tr.style.transform=`translateX(${-n*step()}px)`;};
  function done(){
    clearTimeout(fb);
    if(idx>=total){idx-=total;go(idx,false);}
    busy=false;
  }
  function move(d){
    if(busy)return;
    if(d<0&&idx===0){go(total,false);idx=total;void tr.offsetWidth;}
    busy=true;idx+=d;go(idx,true);
    fb=setTimeout(done,1600);
  }
  tr.addEventListener("transitionend",e=>{if(e.target===tr&&busy)done();});
  const auto=()=>{clearInterval(timer);timer=setInterval(()=>move(1),4000);};
  sl.querySelector(".prev").addEventListener("click",()=>{move(-1);auto();});
  sl.querySelector(".next").addEventListener("click",()=>{move(1);auto();});
  sl.addEventListener("mouseenter",()=>clearInterval(timer));
  sl.addEventListener("mouseleave",auto);
  addEventListener("resize",()=>go(idx,false));
  auto();
})();


/* Poster quảng cáo dạng slide: tự chuyển mỗi 3 giây, lặp vô hạn, rê chuột vào thì tạm dừng */
(function(){
  document.querySelectorAll(".ad-slider").forEach(sl=>{
    const tr=sl.querySelector(".ad-track"),n=tr.children.length;
    if(n<2)return;
    tr.appendChild(tr.children[0].cloneNode(true));
    let i=0,busy=false,timer;
    const go=(k,anim)=>{tr.classList.toggle("no-anim",!anim);tr.style.transform=`translateX(${-k*100}%)`;};
    const next=()=>{
      if(busy)return;
      busy=true;i++;go(i,true);
      setTimeout(()=>{if(i>=n){i=0;go(0,false);}busy=false;},900);
    };
    const auto=()=>{clearInterval(timer);timer=setInterval(next,3000);};
    sl.addEventListener("mouseenter",()=>clearInterval(timer));
    sl.addEventListener("mouseleave",auto);
    auto();
  });
})();


/* Trang Detail: banner quảng cáo bên phải cao bằng khung video chính (ngang hàng trên - dưới khi vừa vào trang) */
(function(){
  if(document.body.classList.contains("fit-page"))return;
  const ad=document.querySelector(".shell > .ad");
  const pl=document.querySelector(".shell main .player");
  if(!ad||!pl)return;
  const sync=()=>{
    if(getComputedStyle(ad).display==="none")return;
    ad.style.height="";ad.style.marginTop="";
    const a=ad.getBoundingClientRect(),p=pl.getBoundingClientRect();
    if(p.height>0){ad.style.alignSelf="flex-start";ad.style.marginTop=Math.max(0,p.top-a.top)+"px";ad.style.height=p.height+"px";}
  };
  addEventListener("load",sync);addEventListener("resize",sync);
  if(window.ResizeObserver)new ResizeObserver(sync).observe(pl);
  sync();
})();
