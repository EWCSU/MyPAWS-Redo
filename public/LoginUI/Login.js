
const loginForm = document.getElementById("loginForm");
const codeForm = document.getElementById("codeForm");
const messageEl = document.getElementById("message");

let pendingEmail = "";
let pendingDemo=false;
let resendTimer;
function showVerification(data,email) {
    pendingDemo=data.demo===true;pendingEmail=data.email||email;
    loginForm.hidden=true;codeForm.hidden=false;document.getElementById('demoAccess').hidden=true;
    document.querySelector('.auth-card > h1').hidden=true;
    document.getElementById('password').value='';document.getElementById('code').value='';
    document.getElementById('code').type=pendingDemo&&data.delivery==='email'?'password':'text';
    const publicCode=document.getElementById('publicDemoCode');publicCode.hidden=!(pendingDemo&&data.delivery==='screen');
    document.getElementById('demoVerificationCode').textContent=publicCode.hidden?'':data.demoCode;
    messageEl.textContent=data.delivery==='screen'?'Enter the code shown above.':'A verification code was sent to your email.';
    startResend(data.resendAfter??60);document.getElementById('code').focus();
}
function startResend(seconds) {
    clearInterval(resendTimer);const button=document.getElementById('resendCode');
    const deadline=Date.now()+seconds*1000;
    const tick=()=>{const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));button.disabled=left>0;button.textContent=left>0?`Resend Code (${left}s)`:'Resend Code';if(!left)clearInterval(resendTimer);};
    if(seconds>0)resendTimer=setInterval(tick,1000);tick();
}

const REDIRECT_AFTER_LOGIN = "/LoginUI/StudentDashboard.html";

async function postJSON(url, body) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify(body)
    });

    const data = await response.json();

    return {
        ok: response.ok,
        data
    };
}

// Step 1: Validate email and password
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    loginForm.setAttribute('aria-busy', 'true');
    messageEl.textContent = "Signing in…";

    const email = document.getElementById("email")
        .value.trim();

    const password = document.getElementById("password")
        .value;

    try {
        const result = await postJSON(window.pawsDemoSelection ? "/api/demo/login" : "/api/auth/login", {
            email,
            password
        });

        if (!result.ok) {
            messageEl.textContent =
                result.data.error || "Login failed.";
            return;
        }

        if (result.data.requiresVerification) {
            showVerification(result.data,email);
            return;
        }

        messageEl.textContent =
            "Unexpected login response. Please try again.";

    } catch (error) {
        console.error("Login error:", error);
        messageEl.textContent =
            "Could not reach the server.";
    } finally {
        button.disabled = false;
        loginForm.removeAttribute('aria-busy');
    }
});

// Step 2: Verify emailed code
codeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = codeForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    codeForm.setAttribute('aria-busy', 'true');
    messageEl.textContent = "Checking your code…";

    const code = document.getElementById("code")
        .value.trim();

    try {
        const result = await postJSON(
            pendingDemo ? "/api/demo/verify-code" : "/api/auth/verify-code",
            {
                email: pendingEmail,
                code
            }
        );

        if (!result.ok) {
            messageEl.textContent =
                result.data.error || "Verification failed.";
            return;
        }


const role = result.data?.user?.role;
if(result.data.demo)try{sessionStorage.removeItem('mypaws-demo-plan-v1');sessionStorage.removeItem('mypaws-demo-plan-v3');}catch{}

if (role === "ADMIN") {
    window.location.href = "/LoginUI/AdminDashboard.html";
} else if (role === "STUDENT") {
    window.location.href = REDIRECT_AFTER_LOGIN;
} else {
    messageEl.textContent = "Unable to determine account role.";
}


    } catch (error) {
        console.error("Verification error:", error);
        messageEl.textContent =
            "Could not reach the server.";
    } finally {
        button.disabled = false;
        codeForm.removeAttribute('aria-busy');
    }
});

document.getElementById('resendCode').addEventListener('click',async()=>{
    const button=document.getElementById('resendCode');if(button.disabled)return;button.disabled=true;
    try{
        const result=await postJSON(pendingDemo?'/api/demo/resend-code':'/api/auth/resend-code',{});
        if(!result.ok){messageEl.textContent=result.data.error||'Unable to resend the code.';startResend(result.data.retryAfter||0);return;}
        document.getElementById('code').value='';
        if(pendingDemo)document.getElementById('demoVerificationCode').textContent=result.data.delivery==='screen'?result.data.demoCode:'';
        messageEl.textContent=pendingDemo&&result.data.delivery==='screen'?'A new code is shown above.':'A new verification code was sent to your email.';
        startResend(result.data.resendAfter??60);document.getElementById('code').focus();
    }catch{messageEl.textContent='Could not reach the server.';button.disabled=false;}
});
