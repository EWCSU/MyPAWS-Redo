(() => {
  const message=document.getElementById('presentationMessage');
  document.getElementById('presentationForm').addEventListener('submit',async event=>{
    event.preventDefault();const input=document.getElementById('presentationKey'),key=input.value;input.value='';
    try {
      const response=await fetch('/api/demo/presentation-authorize',{method:'POST',credentials:'same-origin',headers:{'X-Presentation-Key':key}});
      message.textContent=response.ok?'Email verification authorized for this browser. Return to Sign In and select Alex.':'Presentation access unavailable.';
    }catch{message.textContent='Unable to reach the server.';}
  });
  document.getElementById('disablePresentation').addEventListener('click',async()=>{
    const response=await fetch('/api/demo/presentation-disable',{method:'POST',credentials:'same-origin'});
    message.textContent=response.ok?'Public verification restored for this browser.':'Unable to update verification mode.';
  });
})();
