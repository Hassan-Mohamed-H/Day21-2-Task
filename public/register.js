const registerForm = document.getElementById('registerForm');

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const firstName = document.getElementById('firstName').value.trim();
  const lastName = document.getElementById('lastName').value.trim();
  const username = document.getElementById('username').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value.trim();

  if (!firstName || !lastName || !username || !email || !password) return alert('الرجاء إدخال جميع الحقول');

  try {
    const res = await fetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, username, email, password, role: 'user' })
    });

    const data = await res.json();

    if (res.ok) {
      window.location.href = '/chat';
    } else {
      alert(data.message);
    }
  } catch (err) {
    console.error(err);
    alert('حدث خطأ، حاول مرة أخرى');
  }
});
