const loginForm = document.getElementById('loginForm');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();

  if (!username || !password) return alert('الرجاء إدخال جميع الحقول');

  try {
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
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
