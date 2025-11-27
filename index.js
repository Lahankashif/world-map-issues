var map = L.map('map').setView([30.3753, 69.3451], 5);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18
}).addTo(map);

var marker;
var popup = L.popup();

function onMapClick(e) {
    popup
        .setLatLng(e.latlng)
        .setContent("You clicked the map at " + e.latlng.toString())
        .openOn(map);
}

map.on('click', onMapClick);
async function searchLocation() {
    const apiKey = '983f44e8c3a84b298f27316fbcb46b01';
    const country = document.getElementById('selectCountry').value.trim();
    if (!country) return;
    try {
        const response = await fetch(`https://api.opencagedata.com/geocode/v1/json?q=${encodeURIComponent(country)}&key=${apiKey}`);
        const data = await response.json();

        if (data.results && data.results.length > 0) {
            const lat = data.results[0].geometry.lat;
            const lon = data.results[0].geometry.lng;
            const name = data.results[0].formatted;
            document.getElementById('countryName').textContent = name

            map.setView([lat, lon], 6);

            if (marker) {
                map.removeLayer(marker);
            }

            marker = L.marker([lat, lon]).addTo(map).bindPopup(`Name: ${name} , Lat: ${lat} , Long: ${lon}`).openPopup();
        } else {
            alert("Location not found.");
        }
    } catch (error) {
        console.error('Fetch error:', error);
        alert("Something went wrong while fetching location.");
    }
}
async function funcHunger(countryCode) {
    const response = await fetch(`https://api.worldbank.org/v2/country/${countryCode}/indicator/SN.ITK.DEFC.ZS?format=json`);
    const data = await response.json();
    if (data && data[1] && data[1].length > 0) {
        const entry = data[1].find(item => item.value !== null);

        if (entry) {
            document.getElementById('countryName').textContent = entry.country.value;
            document.getElementById('status').textContent = `Hunger Index in ${entry.date}: ${entry.value}%`;
        } else {
            document.getElementById('status').textContent = "No hunger data available.";
        }
    } else {
        document.getElementById('status').textContent = "Invalid hunger API response.";
    }
}

async function funcEdu(countryCode) {
    const response = await fetch(`https://api.worldbank.org/v2/country/${countryCode}/indicator/SE.SEC.ENRR?format=json`);
    const data = await response.json();
    if (data && data[1] && data[1].length > 0) {
        const entry = data[1].find(item => item.value !== null);

        if (entry) {
            document.getElementById('confidence').textContent = `${entry.value}% school enrollment in ${entry.date}`;
        } else {
            document.getElementById('confidence').textContent = "No education data.";
        }
    } else {
        document.getElementById('confidence').textContent = "Invalid education API response.";
    }
}
async function funcClimate(countryCode) {
    const response = await fetch("climate_risk_api_style.json");
    const data = await response.json();
    const countryData = data.find(c => c.countrycode === countryCode);

    if (countryData) {
        document.getElementById('keywords').textContent = `Vulnerability: ${countryData.vulnerability}, Readiness: ${countryData.readiness}, Gain Index: ${countryData.gainIndex}`;
    } else {
        document.getElementById('keywords').textContent = "No climate data.";
    }
}

async function fetchCC() {
    const country = document.getElementById('selectCountry').value.trim();
    console.log(country);

    const response = await fetch(`https://restcountries.com/v3.1/name/${country}`)
    const data = await response.json();
    const countryCode = data[0].cca2;
    funcHunger(countryCode);
    funcEdu(countryCode);
    funcClimate(countryCode);
}


document.getElementById("selectCountry").addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        event.preventDefault();
        searchLocation();
        fetchCC();
    }
});


var markerLayer = L.layerGroup().addTo(map);
var climateDataCache = [];

// Load climate data once
fetch("climate_risk_api_style.json")
    .then(res => res.json())
    .then(data => {
        climateDataCache = data;
    });
async function loadMarkersByIssue(issue) {
    markerLayer.clearLayers();

    let countries;
    try {
        const countriesRes = await fetch("https://restcountries.com/v3.1/all?fields=name,latlng,cca2");
        if (!countriesRes.ok) throw new Error(`HTTP error! Status: ${countriesRes.status}`);
        countries = await countriesRes.json();
        if (!Array.isArray(countries)) throw new Error("Countries data is not an array");
    } catch (err) {
        console.error("Failed to load countries:", err);
        return;
    }

    for (const country of countries) {
        const latlng = country.latlng;
        if (!latlng) continue;
        const countryCode = country.cca2;
        let popupText = `<strong>${country.name.common}</strong><br>`;

        if (issue === "hunger" || issue === "all") {
            try {
                const hungerRes = await fetch(`https://api.worldbank.org/v2/country/${countryCode}/indicator/SN.ITK.DEFC.ZS?format=json`);
                const hungerData = await hungerRes.json();
                const hungerEntry = hungerData[1]?.find(item => item.value !== null);
                if (hungerEntry) popupText += `Hunger: ${hungerEntry.value}% (${hungerEntry.date})<br>`;
            } catch { }
        }

        if (issue === "education" || issue === "all") {
            try {
                const eduRes = await fetch(`https://api.worldbank.org/v2/country/${countryCode}/indicator/SE.SEC.ENRR?format=json`);
                const eduData = await eduRes.json();
                const eduEntry = eduData[1]?.find(item => item.value !== null);
                if (eduEntry) popupText += `Education: ${eduEntry.value}% (${eduEntry.date})<br>`;
            } catch { }
        }

        if (issue === "climate" || issue === "all") {
            const cData = climateDataCache.find(c => c.countrycode === countryCode);
            if (cData) popupText += `Climate: Vuln ${cData.vulnerability}, Ready ${cData.readiness}<br>`;
        }

        markerLayer.addLayer(L.marker(latlng).bindPopup(popupText));
    }
}
document.getElementById("issueFilter").addEventListener("change", function () {
    console.log(this.value);
    loadMarkersByIssue(this.value);
});
