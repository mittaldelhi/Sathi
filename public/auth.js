const path=location.pathname;
const mode=path==='/register'?'register':path==='/forgot-password'?'reset':'login';
const content=document.querySelector('#auth-content');
document.querySelector('[data-page="'+mode+'"]')?.setAttribute('aria-current','page');
const local=['localhost','127.0.0.1'].includes(location.hostname);
let step=1, email='';
const textField=(label,name,type='text',attrs='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" '+attrs+'></label>';
function passwordField(){
  return '<label>Password<span class="password-wrap"><input required type="password" name="password" minlength="10" maxlength="200" autocomplete="'+(mode==='login'?'current-password':'new-password')+'"><button type="button" data-action="show">Show</button></span></label>';
}
function render(){
  const login=mode==='login', register=mode==='register';
  const heading=login?'Welcome back.':step===1?(register?'Create your account.':'Reset your password.'):(register?'Complete your profile.':'Choose a new password.');
  document.title=heading.replace(/\.$/,'')+' · Saath';
  const copy=login?'Sign in to discover matches and manage your profile.':step===1?(register?'Start with your email. We’ll send a code to confirm it belongs to you.':'Enter your account email to request a reset code.'):'Enter the six-digit code sent to your email. It’s valid for 10 minutes.';
  let fields=step===1?textField('Email address','email','email','autocomplete="email" maxlength="254" placeholder="you@example.com"'):textField('Email code','code','text','inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"');
  if(step===2 && register){
    fields+=textField('Display name','name','text','autocomplete="name" maxlength="70"')+'<div class="pair">'+textField('Age','age','number','min="18" max="100"')+'<label>Gender<select name="gender" required><option value="">Select</option><option>Woman</option><option>Man</option><option>Another gender</option></select></label></div>';
  }
  if(login||step===2)fields+=passwordField();
  if(step===2&&register)fields+='<label class="check"><input required name="consent" type="checkbox">I confirm my eligibility and agree to create a private Saath profile.</label>';
  if(login)fields+='<a class="forgot" href="/forgot-password">Forgot password?</a>';
  const action=login?'Sign in':step===1?'Send email code':register?'Create account':'Update password';
  content.innerHTML=(step===2?'<button class="back" type="button" data-action="back">← Change email</button>':'')+'<h2>'+heading+'</h2><p>'+copy+'</p><form>'+fields+'<div role="status" class="status"></div><button class="primary">'+action+' →</button></form>'+(step===2?'<button class="textlink" data-action="resend">Send a fresh code</button>':'')+'<p class="below">'+(login?'New to Saath? <a href="/register">Create an account</a>':'Already have an account? <a href="/login">Sign in</a>')+'</p>'+(local&&login?'<div class="demo-link"><button data-action="demo">Explore the fictional demo</button></div>':'');
  if(step===1)content.querySelector('[name=email]').value=email;
}
async function send(route,body){
  const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const payload=await r.json();if(!r.ok)throw Error(payload.error||'Please try again.');return payload;
}
const status=t=>{content.querySelector('.status').textContent=t;};
content.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target,button=form.querySelector('.primary');if(button.disabled)return;
  button.disabled=true;status('');
  const values=Object.fromEntries(new FormData(form));
  try{
    if(step===1)email=values.email.trim();
    if(mode!=='login'&&step===1){
      await send('code',{email,purpose:mode});step=2;render();content.querySelector('input')?.focus();return;
    }
    await send(mode,{...values,email,consent:Boolean(values.consent)});
    if(mode==='reset'){location.assign('/login?reset=done');return;}
    location.assign('/app');
  }catch(err){status(err.message);button.disabled=false;}
});
content.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]');if(!button)return;
  const a=button.dataset.action;
  if(a==='show'){const input=button.previousElementSibling;input.type=input.type==='password'?'text':'password';button.textContent=input.type==='password'?'Show':'Hide';return;}
  if(a==='back'){step=1;render();return;}
  button.disabled=true;
  try{
    if(a==='demo'){await send('demo',{});location.assign('/app');return;}
    await send('code',{email,purpose:mode});status('A new code has been requested. Use the most recent email.');
  }catch(err){status(err.message);}finally{button.disabled=false;}
});
render();
if(location.search==='?reset=done')status('Password updated. You can now sign in.');
if(mode==='login')fetch('/api/state').then(r=>{if(r.ok&&location.pathname==='/')location.replace('/app');}).catch(()=>{});
