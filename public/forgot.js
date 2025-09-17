// إرسال OTP
const forgotForm = document.getElementById('forgotForm');
if(forgotForm){
  forgotForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    if (!email) return alert('الرجاء إدخال البريد الإلكتروني');

    try {
      const res = await fetch('/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await res.json();
      alert(data.message);
      if(res.ok) window.location.href = '/new-password';
    } catch (err) {
      console.error(err);
      alert('حدث خطأ، حاول مرة أخرى');
    }
  });
}

// تعيين كلمة مرور جديدة
const newPasswordForm = document.getElementById('newPasswordForm');
if(newPasswordForm){
  newPasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const otp = document.getElementById('otp').value.trim();
    const newPassword = document.getElementById('newPassword').value.trim();
    const confirmPassword = document.getElementById('confirmPassword').value.trim();

    if(!email || !otp || !newPassword || !confirmPassword) return alert('الرجاء إدخال جميع الحقول');

    try {
      const res = await fetch('/new-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword, confirmPassword })
      });

      const data = await res.json();
      alert(data.message);
      if(res.ok) window.location.href = '/index.html';
    } catch(err) {
      console.error(err);
      alert('حدث خطأ، حاول مرة أخرى');
    }
  });
}
