    // Explore the data. Everything here reads data/explore_sales.json and touches only the #explore section.
    (function () {
      var DATA_URL = "data/explore_sales.json";
      var KEYS = ["area", "city", "year", "beds", "pmin", "pmax", "amin", "amax", "garage", "basement", "fireplace"];
      var TRI = ["garage", "basement", "fireplace"];
      var TRI_OPTIONS = [["any", "Any"], ["yes", "Yes"], ["no", "No"], ["unknown", "Unknown"]];
      var BEDS_TOP = 6;
      var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
      var count = new Intl.NumberFormat("en-US");
      var dayCount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

      function $(id) { return document.getElementById(id); }
      var statusEl = $("ex-status");
      var D = null;          // the loaded data
      var state = null;      // the current filters
      var map = null, tiles = null, markers = [], mapReady = false, lastMapArea = null;

      function blankState() {
        return { area: -1, city: -1, year: 0, beds: 0, pmin: null, pmax: null, amin: null, amax: null,
                 garage: "any", basement: "any", fireplace: "any" };
      }

      function esc(text) {
        return String(text).replace(/[&<>"]/g, function (c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
        });
      }

      // ---- The query string -------------------------------------------------------------------
      function numberOrNull(text) {
        if (text === null || text === undefined || String(text).trim() === "") return null;
        var n = Number(text);
        return isFinite(n) && n >= 0 ? n : null;
      }

      function stateFromUrl() {
        var q = new URLSearchParams(location.search);
        var s = blankState();
        var areaName = q.get("area");
        if (areaName) {
          for (var i = 0; i < D.areas.length; i++) if (D.areas[i].name === areaName) s.area = i;
        }
        var cityName = q.get("city");
        if (cityName) {
          for (var j = 0; j < D.cities.length; j++) {
            if (D.cities[j].label === cityName && (s.area === -1 || D.cities[j].area === s.area)) s.city = j;
          }
        }
        var year = Number(q.get("year"));
        if (D.years.indexOf(year) !== -1) s.year = year;
        var beds = Number(q.get("beds"));
        if (beds >= 1 && beds <= BEDS_TOP && beds % 1 === 0) s.beds = beds;
        ["pmin", "pmax", "amin", "amax"].forEach(function (k) { s[k] = numberOrNull(q.get(k)); });
        TRI.forEach(function (k) {
          var v = q.get(k);
          if (v === "yes" || v === "no" || v === "unknown") s[k] = v;
        });
        return s;
      }

      // Our own keys are rewritten; any other query parameters on the page are left alone.
      function viewUrl() {
        var q = new URLSearchParams(location.search);
        KEYS.forEach(function (k) { q.delete(k); });
        if (state.area !== -1) q.set("area", D.areas[state.area].name);
        if (state.city !== -1) q.set("city", D.cities[state.city].label);
        if (state.year) q.set("year", state.year);
        if (state.beds) q.set("beds", state.beds);
        ["pmin", "pmax", "amin", "amax"].forEach(function (k) { if (state[k] !== null) q.set(k, state[k]); });
        TRI.forEach(function (k) { if (state[k] !== "any") q.set(k, state[k]); });
        var text = q.toString();
        return location.pathname + (text ? "?" + text : "") + location.hash;
      }

      function saveUrl() {
        try { history.replaceState(null, "", viewUrl()); } catch (e) { /* e.g. a file:// page: the link just isn't kept */ }
      }

      // ---- Filtering --------------------------------------------------------------------------
      function triPass(mode, v) {
        if (mode === "any") return true;
        if (mode === "yes") return v === 1;
        if (mode === "no") return v === 0;
        return v === D.missing;   // unknown: the dataset left it blank
      }

      function matching() {
        var c = D.columns, s = state, out = [];
        var livingOn = s.amin !== null || s.amax !== null;
        var cityIdx = c.city;
        var cityArea = D.cities.map(function (x) { return x.area; });
        for (var i = 0; i < D.rows_used; i++) {
          if (s.city !== -1 ? cityIdx[i] !== s.city : (s.area !== -1 && cityArea[cityIdx[i]] !== s.area)) continue;
          if (s.year && c.year[i] !== s.year) continue;
          if (s.beds && (s.beds === BEDS_TOP ? c.beds[i] < BEDS_TOP : c.beds[i] !== s.beds)) continue;
          var p = c.price[i];
          if ((s.pmin !== null && p < s.pmin) || (s.pmax !== null && p > s.pmax)) continue;
          if (livingOn) {
            var a = c.living_area_sqft[i];
            // A blank or 0 living area is not a size, so it can't be inside a range.
            if (a <= 0 || (s.amin !== null && a < s.amin) || (s.amax !== null && a > s.amax)) continue;
          }
          if (!triPass(s.garage, c.garage[i]) || !triPass(s.basement, c.basement[i]) || !triPass(s.fireplace, c.fireplace[i])) continue;
          out.push(i);
        }
        return out;
      }

      function median(values) {
        if (!values.length) return null;
        var a = Float64Array.from(values).sort();
        var m = a.length >> 1;
        return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
      }
      function wholeDollars(x) { return Math.floor(x + 0.5); }   // round half up, like the scripts

      // ---- Drawing the results ----------------------------------------------------------------
      function niceMax(m) {
        var unit = Math.pow(10, Math.floor(Math.log(m) / Math.LN10));
        var steps = [1, 1.5, 2, 3, 5, 10];
        for (var i = 0; i < steps.length; i++) if (steps[i] * unit >= m) return steps[i] * unit;
        return 10 * unit;
      }
      function axisLabel(v) {
        if (v === 0) return "$0";
        return v >= 1000000 ? "$" + +(v / 1000000).toFixed(2) + "M" : "$" + +(v / 1000).toFixed(0) + "k";
      }

      function drawCards(idx) {
        var c = D.columns, prices = [], days = [];
        idx.forEach(function (i) {
          prices.push(c.price[i]);
          if (c.days_on_market[i] !== D.missing) days.push(c.days_on_market[i]);
        });
        var mp = median(prices), md = median(days);
        function card(value, label) {
          return '<div class="summary-card"><span class="card-value">' + value + '</span><span class="card-label">' + label + "</span></div>";
        }
        $("ex-cards").innerHTML =
          card(mp === null ? "—" : money.format(wholeDollars(mp)), "median sale price") +
          card(count.format(idx.length), "sales") +
          card(md === null ? "—" : dayCount.format(md), "median days on market");
        $("ex-cards-note").textContent =
          "Median days on market is contract date minus list date, on the " + count.format(days.length) + " of these " +
          count.format(idx.length) + " sales that have both dates. A blank date is never counted as zero.";
        $("ex-summary").textContent = "Showing " + count.format(idx.length) + " of " + count.format(D.rows_used) + " sales.";
      }

      function drawChart(idx) {
        var c = D.columns, byCity = {};
        idx.forEach(function (i) { (byCity[c.city[i]] = byCity[c.city[i]] || []).push(c.price[i]); });
        var rows = Object.keys(byCity).map(function (k) {
          return { label: D.cities[k].label, sales: byCity[k].length, median: wholeDollars(median(byCity[k])) };
        }).sort(function (a, b) { return b.median - a.median; });
        var list = $("ex-bars"), axis = $("ex-axis"), msg = $("ex-chart-status");
        if (!rows.length) {
          list.innerHTML = ""; axis.innerHTML = "";
          msg.textContent = "No sales match these filters."; msg.hidden = false;
          return;
        }
        msg.hidden = true;
        var max = niceMax(rows[0].median), ticks = [0, max / 2, max];
        var grid = '<div class="gridlines" aria-hidden="true">' + ticks.map(function (t) {
          return '<i style="left:' + (t / max) * 100 + '%"></i>';
        }).join("") + "</div>";
        list.innerHTML = rows.map(function (r) {
          var value = money.format(r.median), sales = count.format(r.sales);
          return '<li class="bar-row" title="' + esc(r.label) + ": median " + value + " from " + sales + ' sales">' +
            '<span class="bar-label">' + esc(r.label) + "<small>" + sales + (r.sales === 1 ? " sale" : " sales") + "</small></span>" +
            '<div class="bar-track">' + grid + '<span class="bar" style="width:' + (r.median / max) * 100 + '%"></span></div>' +
            '<span class="bar-value">' + value + "</span></li>";
        }).join("");
        axis.innerHTML = ticks.map(function (t) {
          return '<span style="left:' + (t / max) * 100 + '%">' + axisLabel(t) + "</span>";
        }).join("");
      }

      // ---- Controls ---------------------------------------------------------------------------
      function fillSelect(el, options, selected) {
        el.innerHTML = options.map(function (o) {
          return '<option value="' + o[0] + '"' + (String(o[0]) === String(selected) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
        }).join("");
      }

      function syncControls() {
        fillSelect($("ex-area"), [[-1, "All campus areas"]].concat(D.areas.map(function (a, i) { return [i, a.name]; })), state.area);
        var cityOptions = [[-1, state.area === -1 ? "All cities" : "All cities in this area"]];
        D.cities.forEach(function (ct, i) { if (state.area === -1 || ct.area === state.area) cityOptions.push([i, ct.label]); });
        fillSelect($("ex-city"), cityOptions, state.city);
        fillSelect($("ex-year"), [[0, "Any year"]].concat(D.years.map(function (y) { return [y, y]; })), state.year);
        var beds = [[0, "Any number"]];
        for (var b = 1; b < BEDS_TOP; b++) beds.push([b, b === 1 ? "1 bedroom" : b + " bedrooms"]);
        beds.push([BEDS_TOP, BEDS_TOP + " or more"]);
        fillSelect($("ex-beds"), beds, state.beds);
        TRI.forEach(function (k) {
          TRI_OPTIONS.forEach(function (o) {
            var input = document.querySelector('#ex-' + k + ' input[value="' + o[0] + '"]');
            input.checked = state[k] === o[0];
          });
        });
        setNumber("ex-pmin", state.pmin); setNumber("ex-pmax", state.pmax);
        setNumber("ex-amin", state.amin); setNumber("ex-amax", state.amax);
        syncSlider();
        hints();
        $("ex-clear-map").disabled = state.area === -1;
      }

      function setNumber(id, v) { $(id).value = v === null ? "" : v; }

      var sl;   // the slider's elements and bounds
      function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

      function syncSlider() {
        var lo = clamp(state.amin === null ? sl.min : state.amin, sl.min, sl.max);
        var hi = clamp(state.amax === null ? sl.max : state.amax, sl.min, sl.max);
        if (lo > hi) { var t = lo; lo = hi; hi = t; }   // typed minimum above maximum: the handles stay in order
        sl.lo.value = lo; sl.hi.value = hi;
        var span = sl.max - sl.min, f1 = (lo - sl.min) / span, f2 = (hi - sl.min) / span;
        sl.fill.style.left = "calc(9px + (100% - 18px) * " + f1 + ")";
        sl.fill.style.width = "calc((100% - 18px) * " + (f2 - f1) + ")";
        // When both handles sit at the right end, the lower one must be on top so it can still be dragged left.
        sl.lo.style.zIndex = lo > (sl.min + sl.max) / 2 ? 3 : 1;
        sl.hi.style.zIndex = 2;
      }

      function hints() {
        var ph = $("ex-price-hint"), ah = $("ex-area-hint");
        var badP = state.pmin !== null && state.pmax !== null && state.pmin > state.pmax;
        var badA = state.amin !== null && state.amax !== null && state.amin > state.amax;
        ph.className = "range-hint" + (badP ? " is-warning" : "");
        ph.textContent = badP ? "The minimum is above the maximum, so no sales match." :
          "Sales under " + money.format(D.min_sale_price) + " are always left out of this section.";
        ah.className = "range-hint" + (badA ? " is-warning" : "");
        ah.textContent = badA ? "The minimum is above the maximum, so no sales match." :
          (state.amin === null && state.amax === null) ?
            "Slider runs from " + count.format(sl.min) + " to " + count.format(sl.max) + " sq ft. The ends mean no limit; the boxes accept any value." :
            "Homes with no living area in the data (blank or 0) are left out while this range is set.";
      }

      // ---- The map ----------------------------------------------------------------------------
      function isDark() {
        var t = document.documentElement.getAttribute("data-theme");
        if (t) return t === "dark";
        return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      }

      function setTiles() {
        if (!map) return;
        if (tiles) map.removeLayer(tiles);
        var dark = isDark();
        tiles = L.tileLayer(
          dark ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 18,
            subdomains: dark ? "abcd" : "abc",
            attribution: dark
              ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          }).addTo(map);
      }

      function initMap() {
        if (typeof L === "undefined") {
          $("ex-map").innerHTML = '<p class="chart-status" style="padding:1rem">The map library could not be loaded. Use the Campus area menu instead.</p>';
          return;
        }
        map = L.map("ex-map", { scrollWheelZoom: false });
        setTiles();
        D.areas.forEach(function (a, i) {
          var m = L.marker([a.lat, a.lon], {
            title: a.name,
            alt: a.name,
            icon: L.divIcon({ className: "map-dot-icon", html: '<span class="map-dot"></span>', iconSize: [18, 18], iconAnchor: [9, 9] })
          }).addTo(map);
          m.bindTooltip(esc(a.name), { direction: "top", offset: [0, -10] });
          m.on("click", function () { setArea(i); });
          markers.push(m);
        });
        mapReady = true;
        if (window.matchMedia) {
          var mq = window.matchMedia("(prefers-color-scheme: dark)");
          var onChange = function () { setTiles(); };
          if (mq.addEventListener) mq.addEventListener("change", onChange); else if (mq.addListener) mq.addListener(onChange);
        }
      }

      function syncMap(idx) {
        if (!mapReady) return;
        var counts = {};
        idx.forEach(function (i) { var a = D.cities[D.columns.city[i]].area; counts[a] = (counts[a] || 0) + 1; });
        if (state.area !== lastMapArea) {
          lastMapArea = state.area;
          if (state.area === -1) {
            map.fitBounds(L.latLngBounds(D.areas.map(function (a) { return [a.lat, a.lon]; })), { padding: [24, 24], maxZoom: 5 });
          } else {
            map.setView([D.areas[state.area].lat, D.areas[state.area].lon], 10);
          }
        }
        markers.forEach(function (m, i) {
          m.setTooltipContent(esc(D.areas[i].name) + "<br>" + count.format(counts[i] || 0) + " sales in view");
          var el = m.getElement();
          if (el) el.classList.toggle("is-selected", i === state.area);
        });
        $("ex-map").classList.toggle("map-has-selection", state.area !== -1);
        $("ex-map-status").textContent = state.area === -1 ? "No area selected." : "Selected: " + D.areas[state.area].name;
      }

      // ---- Wiring -----------------------------------------------------------------------------
      function render() {
        var idx = matching();
        drawCards(idx);
        drawChart(idx);
        syncMap(idx);
        saveUrl();
      }

      function setArea(i) {
        state.area = i;
        if (state.city !== -1 && i !== -1 && D.cities[state.city].area !== i) state.city = -1;
        syncControls();
        render();
      }

      function onNumber(id, key) {
        $(id).addEventListener("input", function () {
          state[key] = numberOrNull(this.value);
          syncSlider(); hints(); render();
        });
      }

      function wire() {
        $("ex-area").addEventListener("change", function () { setArea(Number(this.value)); });
        $("ex-city").addEventListener("change", function () { state.city = Number(this.value); render(); });
        $("ex-year").addEventListener("change", function () { state.year = Number(this.value); render(); });
        $("ex-beds").addEventListener("change", function () { state.beds = Number(this.value); render(); });
        onNumber("ex-pmin", "pmin"); onNumber("ex-pmax", "pmax");
        onNumber("ex-amin", "amin"); onNumber("ex-amax", "amax");

        // The two slider handles. A handle at its end means "no limit", so the box is emptied.
        function fromSlider(which) {
          var lo = Number(sl.lo.value), hi = Number(sl.hi.value);
          if (which === "lo" && lo > hi) { lo = hi; sl.lo.value = lo; }
          if (which === "hi" && hi < lo) { hi = lo; sl.hi.value = hi; }
          state.amin = lo <= sl.min ? null : lo;
          state.amax = hi >= sl.max ? null : hi;
          setNumber("ex-amin", state.amin); setNumber("ex-amax", state.amax);
          syncSlider(); hints(); render();
        }
        sl.lo.addEventListener("input", function () { fromSlider("lo"); });
        sl.hi.addEventListener("input", function () { fromSlider("hi"); });

        TRI.forEach(function (k) {
          $("ex-" + k).innerHTML = TRI_OPTIONS.map(function (o) {
            return '<label><input type="radio" name="ex-' + k + '" value="' + o[0] + '"> ' + o[1] + "</label>";
          }).join("");
          $("ex-" + k).addEventListener("change", function (e) { state[k] = e.target.value; render(); });
        });

        $("ex-clear-map").addEventListener("click", function () { setArea(-1); });
        $("ex-reset").addEventListener("click", function () {
          state = blankState(); syncControls(); render(); $("ex-copy-status").textContent = "";
        });
        $("ex-copy").addEventListener("click", copyLink);
      }

      function copyLink() {
        var url = new URL(viewUrl(), location.href).href;
        var note = $("ex-copy-status"), box = $("ex-link");
        function fallback() {
          box.hidden = false; box.value = url; box.focus(); box.select();
          note.textContent = "Press Ctrl+C (or Cmd+C) to copy the link below.";
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            box.hidden = true; note.textContent = "Link copied.";
          }, fallback);
        } else {
          fallback();
        }
      }

      // ---- Start ------------------------------------------------------------------------------
      fetch(DATA_URL)
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (d) {
          D = d;
          var seen = {};
          D.columns.year.forEach(function (y) { if (y !== D.missing) seen[y] = true; });
          D.years = Object.keys(seen).map(Number).sort(function (a, b) { return b - a; });
          sl = { lo: $("ex-amin-range"), hi: $("ex-amax-range"), fill: $("ex-fill"),
                 min: D.living_area_slider.min, max: D.living_area_slider.max };
          [sl.lo, sl.hi].forEach(function (el) {
            el.min = sl.min; el.max = sl.max; el.step = D.living_area_slider.step;
          });
          state = stateFromUrl();
          wire();
          syncControls();
          statusEl.hidden = true;
          $("ex-app").hidden = false;     // shown before the map is built, so Leaflet can measure it
          initMap();
          $("ex-rule").textContent =
            "Rule: sales of " + money.format(D.min_sale_price) + " or more, " + count.format(D.rows_used) + " of " +
            count.format(D.rows_in_source) + " rows (" + count.format(D.rows_under_min_price) + " under " +
            money.format(D.min_sale_price) + " are left out). Prices are rounded to whole dollars, and the median is used, not the mean. " +
            "The sale year is the year the sale closed; the latest year only covers part of the year, because the data was collected in March 2026.";
          render();
        })
        .catch(function () {
          statusEl.textContent = "The data could not be loaded. Open data/explore_sales.json to see the figures.";
          statusEl.hidden = false;
        });
    })();
