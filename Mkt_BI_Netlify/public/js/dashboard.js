(function () {
  "use strict";

  const REPORT_KEYS = [
    { id: "executive", label: "Ejecutivo", icon: "📊", audience: "Dirección / C-Level" },
    { id: "manager", label: "Manager", icon: "📋", audience: "Supervisores" },
    { id: "analyst", label: "Analista", icon: "🔬", audience: "BI / Data Science" },
    { id: "operations", label: "Operaciones", icon: "🎯", audience: "Agentes / Team Leads" },
  ];

  const REPORT_PATH = (id) => `/reports/reporte_${id}.html`;

  let payload = null;
  let htmlReportBlobs = {};

  const $ = (sel) => document.querySelector(sel);

  function revokeBlobUrls() {
    Object.values(htmlReportBlobs).forEach((url) => URL.revokeObjectURL(url));
    htmlReportBlobs = {};
  }

  function statusClass(color) {
    if (color === "rojo") return "status-red";
    if (color === "amarillo") return "status-yellow";
    return "status-green";
  }

  function sevClass(sev) {
    if (sev === "critical") return "critical";
    if (sev === "warning") return "warning";
    return "";
  }

  function urgClass(u) {
    if (u === "immediate") return "immediate";
    if (u === "this_week") return "this_week";
    return "";
  }

  function mdToHtml(md) {
    if (!md) return '<p class="empty">Sin narrativa disponible.</p>';
    let html = md.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    const lines = html.split("\n");
    const out = [];
    let inTable = false;
    let headerDone = false;

    for (const raw of lines) {
      const t = raw.trim();
      if (t.startsWith("|") && t.endsWith("|")) {
        if (!inTable) {
          out.push("<table><tbody>");
          inTable = true;
          headerDone = false;
        }
        if (t.replace(/[|\-\s:]/g, "") === "") continue;
        const cells = t.split("|").filter((c) => c.trim());
        const tag = !headerDone ? "th" : "td";
        out.push(
          "<tr>" +
            cells.map((c) => `<${tag}>${c.trim()}</${tag}>`).join("") +
            "</tr>"
        );
        if (!headerDone) headerDone = true;
      } else {
        if (inTable) {
          out.push("</tbody></table>");
          inTable = false;
        }
        if (!t) continue;
        if (t.startsWith("## "))
          out.push(`<p><strong>${t.slice(3)}</strong></p>`);
        else if (t.startsWith("- "))
          out.push(`<p>• ${t.slice(2)}</p>`);
        else out.push(`<p>${t}</p>`);
      }
    }
    if (inTable) out.push("</tbody></table>");
    return out.join("\n");
  }

  function renderKpis(kpis) {
    const grid = $("#kpi-grid");
    if (!kpis || !kpis.length) {
      grid.innerHTML = '<p class="empty">Sin KPIs en el payload.</p>';
      return;
    }
    grid.innerHTML = kpis
      .map((k) => {
        const colorCls =
          k.color === "red" ? "red" : k.color === "green" ? "green" : "";
        return `<div class="kpi-card">
          <div class="kpi-value ${colorCls}">${k.value ?? "-"}</div>
          <div class="kpi-label">${k.label ?? ""}</div>
          ${k.sub ? `<div class="kpi-sub">${k.sub}</div>` : ""}
        </div>`;
      })
      .join("");
  }

  function renderAlerts(alerts) {
    const el = $("#alerts-list");
    const list = alerts || [];
    if (!list.length) {
      el.innerHTML = '<p class="empty">No hay alertas activas.</p>';
      return;
    }
    el.innerHTML = list
      .map(
        (a) => `<div class="alert-item ${sevClass(a.severity)}">
        <strong>${a.title}</strong><br/>
        <span style="color:var(--muted)">${a.impact || ""}</span>
      </div>`
      )
      .join("");
  }

  function renderActions(actions) {
    const el = $("#actions-list");
    const list = actions || [];
    if (!list.length) {
      el.innerHTML = '<p class="empty">No hay acciones pendientes.</p>';
      return;
    }
    el.innerHTML = list
      .map(
        (a, i) => `<div class="action-item ${urgClass(a.urgency)}">
        <strong>${i + 1}. ${a.action}</strong><br/>
        <span style="color:var(--muted)">${a.reason || ""} · ${a.owner || "-"} · ${a.horizon || "-"}</span>
      </div>`
      )
      .join("");
  }

  function renderChart(daily) {
    const wrap = $("#volume-chart");
    if (!daily || !daily.length) {
      wrap.innerHTML = '<p class="empty">Sin serie diaria.</p>';
      return;
    }
    const max = Math.max(...daily.map((d) => d.leads || 0), 1);
    wrap.innerHTML =
      '<div class="chart-bars">' +
      daily
        .slice(-14)
        .map((d) => {
          const h = Math.round(((d.leads || 0) / max) * 100);
          const label = (d.date || "").slice(5);
          return `<div class="chart-bar-wrap">
            <div class="chart-bar" style="height:${Math.max(h, 4)}%" title="${d.leads} leads"></div>
            <span class="chart-label">${label}</span>
          </div>`;
        })
        .join("") +
      "</div>";
  }

  function renderNarratives(narratives) {
    REPORT_KEYS.forEach((r) => {
      const el = document.getElementById(`narrative-${r.id}`);
      if (!el) return;
      const text = narratives && narratives[r.id];
      el.innerHTML = mdToHtml(text || "");
    });
  }

  function renderReportTabs() {
    const tabs = $("#report-audience-tabs");
    const links = $("#report-external-links");
    tabs.innerHTML = REPORT_KEYS.map(
      (r, i) =>
        `<button type="button" class="tab${i === 0 ? " active" : ""}" data-report="${r.id}">${r.icon} ${r.label}</button>`
    ).join("");
    links.innerHTML = REPORT_KEYS.map(
      (r) =>
        `<a href="${REPORT_PATH(r.id)}" target="_blank" rel="noopener">Abrir ${r.label} ↗</a>`
    ).join(" · ");

    tabs.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
        btn.classList.add("active");
        loadReportFrame(btn.dataset.report);
      });
    });
  }

  function loadReportFrame(id) {
    const frame = $("#report-frame");
    const err = $("#report-frame-error");
    if (htmlReportBlobs[id]) {
      frame.src = htmlReportBlobs[id];
      err.classList.remove("visible");
      return;
    }
    frame.src = REPORT_PATH(id) + "?_=" + Date.now();
    frame.onload = () => {
      try {
        const doc = frame.contentDocument;
        if (doc && doc.body && doc.body.innerText.trim().length < 20) {
          throw new Error("empty");
        }
        err.classList.remove("visible");
      } catch (_) {
        /* cross-origin: asumimos OK si cargó */
        err.classList.remove("visible");
      }
    };
  }

  function applyPayload(data) {
    payload = data;
    const sys = data.system || {};
    const status = sys.status || { color: "verde", label: "Sin datos" };
    const meta = data.meta || {};

    $("#generated-at").textContent = meta.generated_at
      ? new Date(meta.generated_at).toLocaleString("es-MX")
      : "—";
    $("#version-badge").textContent = "v" + (meta.version || "?");

    const score = sys.health_score ?? "—";
    $("#health-score").innerHTML = `${score}<span>/100</span>`;
    $("#health-label").textContent = status.label || "Sin estado";
    $("#health-reasons").textContent =
      status.reasons && status.reasons[0]
        ? status.reasons[0]
        : "Actualizado desde dashboard_payload.json";

    const statusBadge = $("#status-badge");
    statusBadge.textContent = status.label || "Estable";
    statusBadge.className = "badge " + statusClass(status.color);

    renderKpis(data.kpis);
    renderAlerts(sys.alerts);
    renderActions(sys.actions);
    renderChart(data.operations && data.operations.daily_volumes);
    renderNarratives(data.narratives);

    const fc = data.forecast || {};
    $("#forecast-summary").textContent = fc.recommended_value
      ? `Previsión ~${fc.recommended_value} · ${fc.method || ""} · MASE ${fc.mase ?? "N/A"}`
      : "Sin forecast disponible";
  }

  async function fetchPayload() {
    const err = $("#load-error");
    err.classList.remove("visible");
    try {
      const res = await fetch("/data/dashboard_payload.json?_=" + Date.now());
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      applyPayload(data);
    } catch (e) {
      err.textContent =
        "No se pudo cargar dashboard_payload.json. " +
        (e.message || "") +
        " — Usa «Cargar JSON» para probar con un archivo local.";
      err.classList.add("visible");
    }
  }

  function initTabs() {
    document.querySelectorAll(".main-tabs .tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const panelId = tab.dataset.panel;
        document
          .querySelectorAll(".main-tabs .tab")
          .forEach((t) => t.classList.remove("active"));
        document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
        tab.classList.add("active");
        document.getElementById(panelId).classList.add("active");
      });
    });
  }

  function initUpload() {
    const input = $("#json-upload");
    $("#btn-upload").addEventListener("click", () => input.click());
    input.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const normalized =
            data.payload && data.reports ? mergeBundle(data) : data;
          applyPayload(normalized);
          $("#load-error").classList.remove("visible");
        } catch (err) {
          $("#load-error").textContent = "JSON inválido: " + err.message;
          $("#load-error").classList.add("visible");
        }
      };
      reader.readAsText(file);
    });
  }

  /** Acepta salida de DashboardPayloadBuilder: { payload, reports } o FinalReportBundle */
  function mergeBundle(bundle) {
    revokeBlobUrls();
    const p = bundle.payload || bundle;
    const reports = bundle.reports || {};
    const fromFinal = bundle.structured && bundle.reports;

    if (fromFinal) {
      const rep = bundle.reports;
      p.narratives = {
        executive: (rep.executive && rep.executive.content) || "",
        manager: (rep.manager && rep.manager.content) || "",
        analyst: (rep.analyst && rep.analyst.content) || "",
        operations: (rep.operations && rep.operations.content) || "",
      };
    }

    Object.entries(reports).forEach(([key, html]) => {
      if (typeof html === "string" && html.includes("<!DOCTYPE")) {
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        htmlReportBlobs[key] = URL.createObjectURL(blob);
      }
    });

    return p;
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTabs();
    initUpload();
    renderReportTabs();
    loadReportFrame("executive");
    fetchPayload();
    $("#btn-refresh").addEventListener("click", fetchPayload);
  });
})();
