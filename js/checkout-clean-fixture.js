/* Isolated fixture. Used only by checkout-clean-review.html; never part of a production release. */
(function () {
  "use strict";
  if (!document.documentElement.hasAttribute("data-checkout-review")) return;
  var rem=matchMedia("(prefers-color-scheme:dark)");
  var h=document.documentElement;h.dataset.theme=rem.matches?"dark":"light";
  document.querySelector(".review-theme").onclick=function(){h.dataset.theme=h.dataset.theme==="dark"?"light":"dark";};
  var mask={id:"demo-mask",name:"V_V Mask",handle:"misery-v_v-sleeping-mask",image:"/img/mask-front-light.jpg",shipsAt:"2027-09-11"};
  var cart=[{id:mask.id,qty:1,size:"One size",price:160}];
  window.MP={PRODUCTS:{"demo-mask":mask},readCart:function(){return cart.slice();},writeCart:function(next){cart=next;},setCart:function(next){cart=next;}};
  var values=new Map([
    ["chat_token","demo-only"],["mp_receipt","sample@example.com"],
    ["mp_taxloc",JSON.stringify({country:"CA",postal:"M5H 1A1"})],
    ["mp_ship",JSON.stringify({name:"Sample Buyer",line1:"10 Example St",city:"Toronto",state:"ON",postal_code:"M5H 1A1",country:"CA",email:"sample@example.com"})]
  ]);
  Storage.prototype.getItem=function(key){return values.get(key)||null;};
  Storage.prototype.setItem=function(key,value){values.set(key,String(value));};
  Storage.prototype.removeItem=function(key){values.delete(key);};
  var json=function(data,status){return Promise.resolve(new Response(JSON.stringify(data),{status:status||200,headers:{"content-type":"application/json"}}));};
  window.fetch=function(input,init){
    var u=new URL(input instanceof Request?input.url:input,location.href),d=init&&init.body?JSON.parse(init.body):{},p=u.pathname;
    if(p==="/api/geo")return json({country_code:"CA"});
    if(p==="/api/stripe/config")return json({enabled:true,publishableKey:"pk_test_checkout_preview",currency:"cad"});
    if(p==="/api/powers")return json({ok:true,catalog:[],owned:[]});
    if(p==="/api/stripe/quote"){
      var items=[{id:mask.id,title:mask.name,size:"One size",qty:1,unit:16000}];
      if(!d.address)return json({ok:true,items:items,subtotal:16000,needsAddress:true});
      if(d.address.country!=="CA"&&d.address.country!=="US")return json({error:"This sample only includes Canadian and US shipping."},409);
      var shipping=d.rate==="express"?1800:0,tax=Math.round((16000+shipping)*.13);
      return json({ok:true,items:items,subtotal:16000,shipping:shipping,tax:tax,total:16000+shipping+tax,
        quote:"demo-quote",rate:d.rate||"standard",rates:[{id:"standard",name:"Standard",amount:0,eta:"3–7 business days"},{id:"express",name:"Express",amount:1800,eta:"1–2 business days"}]});
    }
    if(p==="/api/stripe/intent"){
      if(d.code&&d.code.toUpperCase()!=="DEMO")return json({promo:"invalid"},400);
      var sub=d.product==="vip"?499:d.quote?16000:({500:499,1100:999,2400:1999,6500:4999}[d.pack]||999);
      var discount=d.code?Math.round(sub*.10):0,tax=Math.round((sub-discount)*.13);
      return json({ok:true,clientSecret:"demo-order-not-a-payment",subtotal:sub,discount:discount,tax:tax,total:sub-discount+tax,product:d.product==="stars"?"stars_"+d.pack:d.product,code:d.code});
    }
    return json({error:"Not available in the demo."},404);
  };
  window.Stripe=function(){
    return {
      elements:function(){
        return {create:function(type){
          var listeners={},el=null;
          return {on:function(name,f){listeners[name]=f;},mount:function(parent){
            if(type==="expressCheckout"){
              el=document.createElement("button");el.type="button";el.className="review-wallet";el.textContent="Try wallet · Demo";
              el.onclick=function(){listeners.click&&listeners.click({resolve:function(){}});if(listeners.confirm)listeners.confirm({billingDetails:{email:"sample@example.com"},paymentFailed:function(){}});};
              queueMicrotask(function(){listeners.ready&&listeners.ready({availablePaymentMethods:{applePay:true}});});
            }else{
              el=document.createElement("div");el.className="review-card";el.setAttribute("aria-label","Sample card fields, no card details needed");
              el.innerHTML='<div class="review-field">•••• &nbsp; •••• &nbsp; •••• &nbsp; 4242 &nbsp; · &nbsp; Demo card</div><div class="review-field">MM / YY</div><div class="review-field">CVC</div>';
              queueMicrotask(function(){listeners.ready&&listeners.ready();});
            }
            parent.appendChild(el);
          },unmount:function(){if(el)el.remove();},destroy:function(){if(el)el.remove();}};
        },update:function(){},submit:function(){return Promise.resolve({});}};
      },
      confirmPayment:function(){return new Promise(function(resolve){setTimeout(function(){resolve({paymentIntent:{id:"pi_demo_123456",status:"succeeded"}});},380);});}
    };
  };
  document.querySelectorAll("[data-demo]").forEach(function(button){
    button.addEventListener("click",function(){
      if(button.dataset.demo==="stars")MPPay.stars(1100,null,button);
      else if(button.dataset.demo==="vip")MPPay.vip(null,button);
      else {cart=[{id:mask.id,qty:1,size:"One size",price:160}];MPPay.clothing(null,button);}
    });
  });
})();
