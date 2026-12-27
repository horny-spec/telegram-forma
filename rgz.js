// Pretraga kucnih brojeva iz RGZ registra; Photon ostaje kao rezerva.
const photonPretraga = pretrazi;
let ulice = null;

const bez = t => t.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

async function ucitajUlice() {
  if (!ulice) {
    const r = await fetch('adrese/ulice.json');
    if (!r.ok) throw new Error(r.status);
    ulice = (await r.json()).map(([u, m], i) => ({ u, m, i, k: bez(u), sve: bez(u + ' ' + m) }));
  }
  return ulice;
}

async function izRegistra(query) {
  const m = query.match(/^(.*?\D)\s+(\d{1,4}\s?[a-zčćšžđ]?(?:\/\d+)?)(?:[\s,]+(.*))?$/i);
  if (!m) return [];
  const broj = m[2].replace(/\s/g, '').toUpperCase();
  const reci = bez(m[1] + ' ' + (m[3] || '')).split(/[\s,]+/).filter(Boolean);
  const prva = bez(m[1]).trim();
  const nadjene = (await ucitajUlice())
    .filter(x => reci.every(r => x.sve.includes(r)))
    .sort((a, b) => (b.k.startsWith(prva) - a.k.startsWith(prva)) || a.u.length - b.u.length)
    .slice(0, 40);
  const delovi = {};
  const rezultati = [];
  for (const x of nadjene) {
    const d = x.i % 64;
    delovi[d] ??= await (await fetch(`adrese/b${d}.json`)).json();
    const tacka = delovi[d][x.i]?.[broj];
    if (tacka) rezultati.push({ naziv: `${x.u} ${broj}, ${x.m}`, lat: tacka[0], lon: tacka[1] });
    if (rezultati.length === 8) break;
  }
  return rezultati;
}

pretrazi = async function (query) {
  let nadjeno = [];
  try { nadjeno = await izRegistra(query); } catch (e) { console.log(e); }
  if (addressInput.value.trim() !== query) return;   // korisnik je u medjuvremenu kucao
  if (!nadjeno.length) return photonPretraga(query);

  suggestionsBox.innerHTML = '';
  for (const a of nadjeno) {
    const div = document.createElement('div');
    div.className = 'suggestion-item';
    div.textContent = '✔️ ' + a.naziv;
    div.onclick = () => {
      searchId++;
      addressInput.value = a.naziv;
      state.lat = a.lat;
      state.lon = a.lon;
      state.tacno = true;
      suggestionsBox.style.display = 'none';
      mapStatus.textContent = "✅ Tačan kućni broj iz RGZ registra";
      mapStatus.className = "map-status status-ok";
    };
    suggestionsBox.appendChild(div);
  }
  suggestionsBox.style.display = 'block';
};

addressInput.addEventListener('input', () => { state.tacno = false; });
