const openAddQqunPopup = document.getElementById('openAddQqunPopup');
const openTagsPopup = document.getElementById('openTagsPopup');
const mainList = document.getElementById('mainList');
const errorBox = document.getElementById('error');
const searchInput = document.getElementById('searchInput');
const addQqunPopupBG = document.getElementById('addQqunPopupBG');
const addQqunPopupForm = document.getElementById('addQqunPopupForm');
const addQqunPopupTagsList = document.getElementById('addQqunPopupTagsList');
const addQqunPopupTagsSearchBar = document.getElementById('addQqunPopupTagsSearchBar');
const addQqunPopupTagsSearchList = document.getElementById('addQqunPopupTagsSearchList');
const addQqunPopupAdd = document.getElementById('addQqunPopupAdd');
const addQqunPopupClose = document.getElementById('addQqunPopupClose');
const tagsPopupBG = document.getElementById('tagsPopupBG');
const tagsPopupAdd = document.getElementById('tagsPopupAdd');
const tagsPopupList = document.getElementById('tagsPopupList');
const tagsPopupClose = document.getElementById('tagsPopupClose');

var mainSearch = "";
var addQqunPopupCurrentTagsList = [];
var addQqunPopupTagsSearch = "";
var addQqunPopupTagsSearchHead = null;;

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

// mise à jour des listes 
async function refreshMainList() {
  const gens = await api('/api/gens?search=' + encodeURIComponent(mainSearch));
  mainList.replaceChildren(...gens.map((qqun) => {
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
      await refreshMainList();
    }));

    li.append(button);
    return li;
  }));
}

async function refreshAddQqunPopupTagsList() {
  addQqunPopupTagsList.replaceChildren(...addQqunPopupCurrentTagsList.map((tag) => {
    const bubble = document.createElement('div');
    bubble.classList.add('tag-bubble');

    const icon = document.createElement('img');
    icon.src = `/icons/${tag.code}.svg`;
    icon.classList.add('tag-icon');

    const name = document.createElement('div');
    name.classList.add('tag-name');
    name.textContent = tag.nom;

    const button = document.createElement('button');
    button.classList.add('tag-delete-button');
    button.textContent = "×";
    button.addEventListener('click', () => {
      addQqunPopupCurrentTagsList = addQqunPopupCurrentTagsList.filter((tagg) => (
        tagg.id !== tag.id
      ))
      attempt(async () => {
        await refreshAddQqunPopupTagsList();
      });
    });
    
    bubble.append(icon);
    bubble.append(name);
    bubble.append(button);
    return bubble;
  }));
}

async function refreshAddQqunPopupTagsSearchList() {
  if (!addQqunPopupTagsSearch) {
    addQqunPopupEmptySearchList();
  } else {
    const tags = await api('/api/tags?search=' + encodeURIComponent(addQqunPopupTagsSearch));
    if (tags.length === 0) {
      addQqunPopupEmptySearchList();
    } else {
      addQqunPopupTagsSearchHead = {
        id: tags[0].id,
        code: tags[0].code,
        nom: tags[0].nom
      };
      addQqunPopupTagsSearchList.replaceChildren(...tags.map((tag) => {
        const bubble = document.createElement('div');
        bubble.classList.add('tag-bubble');
        bubble.classList.add('tag-bubble-search');
        bubble.addEventListener('click', () => {
          addQqunPopupAddTag(tag.id, tag.code, tag.nom);
        })
  
        const icon = document.createElement('img');
        icon.src = `/icons/${tag.code}.svg`;
        icon.classList.add('tag-icon');
  
        const name = document.createElement('div');
        name.classList.add('tag-name');
        name.textContent = tag.nom;
        
        bubble.append(icon);
        bubble.append(name);
        return bubble;
      }));
    }
  }
}

async function refreshTagsPopupList() {
  const tags = await api('/api/tags')
  tagsPopupList.replaceChildren(...tags.map((tag) => {
    const bubble = document.createElement('div');
    bubble.classList.add('tag-bubble');

    const icon = document.createElement('img');
    icon.src = `/icons/${tag.code}.svg`;
    icon.classList.add('tag-icon');

    const name = document.createElement('div');
    name.classList.add('tag-name');
    name.textContent = tag.nom;

    const button = document.createElement('button');
    button.classList.add('tag-delete-button');
    button.textContent = "×";
    button.addEventListener('click', () => {
      attempt(async () => {
        await api(`/api/tags/${tag.id}`, { method: 'DELETE' });
        await refreshTagsPopupList();
      });
    });
    
    bubble.append(icon);
    bubble.append(name);
    bubble.append(button);
    return bubble;
  }))
}

// recherche avec la barre de recherche
searchInput.addEventListener('input', () => {
  mainSearch = searchInput.value.trim().toLowerCase();
  attempt(async () => {
    await refreshMainList();
  })
});


// Le popup ajouter qqun

openAddQqunPopup.addEventListener('click', () => {
  addQqunPopupBG.classList.remove("hidden");
})

function closeAddQqunPopup() {
  addQqunPopupBG.classList.add("hidden")
}

addQqunPopupTagsSearchBar.addEventListener('input', () => {
  addQqunPopupTagsSearch = addQqunPopupTagsSearchBar.value.trim().toLowerCase();
  attempt(async () => {
    await refreshAddQqunPopupTagsSearchList();
  })
})

function addQqunPopupEmptySearchList() {
  addQqunPopupTagsSearchList.innerHTML = '';
  addQqunPopupTagsSearchHead = null
}

function addQqunPopupAddTag(id, code, nom) {
  if (!addQqunPopupCurrentTagsList.some((tag) => tag.id === id)) {
    addQqunPopupCurrentTagsList.push({ id: id, code: code, nom: nom });
  }
  addQqunPopupTagsSearchBar.value = '';
  addQqunPopupTagsSearch = '';
  addQqunPopupEmptySearchList();
  refreshAddQqunPopupTagsList();
}

addQqunPopupTagsSearchBar.onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (addQqunPopupTagsSearchHead !== null) {
      addQqunPopupAddTag(
        addQqunPopupTagsSearchHead.id,
        addQqunPopupTagsSearchHead.code,
        addQqunPopupTagsSearchHead.nom
      )
    }
  };
};

addQqunPopupForm.addEventListener('submit', (event) => {
  event.preventDefault();
  attempt(async () => {
    const newQqun = await api('/api/gens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(addQqunPopupForm))),
    });
    for (const tag of addQqunPopupCurrentTagsList) {
      await api('/api/liens-gens-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qqun_id: newQqun.id,
          tag_id: tag.id
        })
      });
    }
    addQqunPopupForm.reset();
    addQqunPopupCurrentTagsList = [];
    refreshAddQqunPopupTagsList();
    closeAddQqunPopup();
    await refreshMainList();
  });
});

addQqunPopupClose.addEventListener('click', closeAddQqunPopup);



// le popup des tags

// ouvrir et fermer tagsPopup
openTagsPopup.addEventListener('click', () => {
  tagsPopupBG.classList.remove("hidden");
  attempt(async () => {
    await refreshTagsPopupList();
  })
})
tagsPopupClose.addEventListener('click', () => {
  tagsPopupBG.classList.add("hidden");
})

// action du clique sur "Ajouter un tag"
tagsPopupAdd.addEventListener('submit', (event) => {
  event.preventDefault();
  attempt(async () => {
    const tag = Object.fromEntries(new FormData(tagsPopupAdd));
    tag.icone = await tag.icone.text(); // svg en texte
    await api('/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tag),
    });
    tagsPopupAdd.reset();
    await refreshTagsPopupList();
  });
});

attempt(refreshMainList);
