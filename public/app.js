const addQqun = document.getElementById('addQqun');
const addTag = document.getElementById('addTag');
const list = document.getElementById('list');
const errorBox = document.getElementById('error');
const searchInput = document.getElementById('searchInput')

var search = "";

// fait une requête vers une fonciton de ../server.js
async function api(url, options) {
  const res = await fetch(url, options);
  if (res.status === 401) location.href = '/login'; // session expirée
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Erreur ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

// try action() except erreur
async function attempt(action) {
  errorBox.textContent = '';
  try {
    await action();
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

// met à jour la liste
async function refresh() {
  const gens = await api('/api/gens?search=' + encodeURIComponent(search));
  list.replaceChildren(...gens.map((qqun) => {
    const li = document.createElement('li');

    li.textContent = qqun.pseudo + " : " + [
      "pseudo", "prenom", "nom", "tel", "mail", "discord", "insta", "anniv", "ville", "travail", "plus"
    ].filter((champs) => (
      qqun[champs] !== null
    )).map((champs) => (
      champs + " = " + qqun[champs]
    )).join(", ");

    const button = document.createElement('button');
    button.textContent = 'Supprimer';
    button.addEventListener('click', () => attempt(async () => {
      await api(`/api/gens/${qqun.id}`, { method: 'DELETE' });
      await refresh();
    }));

    li.append(button);
    return li;
  }));
}

// action du clique sur "Ajouter qqun"
addQqun.addEventListener('submit', (event) => {
  event.preventDefault();
  attempt(async () => {
    await api('/api/gens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(addQqun))),
    });
    addQqun.reset();
    await refresh();
  });
});

// action du clique sur "Ajouter un tag"
addTag.addEventListener('submit', (event) => {
  event.preventDefault();
  attempt(async () => {
    const tag = Object.fromEntries(new FormData(addTag));
    tag.icone = await tag.icone.text(); // svg en texte
    await api('/api/tag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tag),
    });
    addTag.reset();
    await refresh();
  });
});


// recherche avec la barre de recherche
function typingInSeachInput() {
  attempt(async () => {
    search = searchInput.value.trim().toLowerCase();
    await refresh();
  })
}
searchInput.addEventListener('input', typingInSeachInput);



function applySearch() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return render(entries);
  const ranked = entries
    .map(entry => ({ entry, rank: matchRank(entry, q) }))
    .filter(r => r.rank !== -1)
    .sort((a, b) => a.rank - b.rank);
  render(ranked.map(r => r.entry));
}

attempt(refresh);
