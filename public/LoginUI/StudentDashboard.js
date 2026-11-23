
    const $ = id => document.getElementById(id);

    function formatDate(value) {
      if (!value) return "Not available";

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) {
        return "Not available";
      }

      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
      });
    }

    async function loadDashboard() {
      try {
        const response = await fetch("/api/student/me", {
          credentials: "same-origin",
          cache: "no-store"
        });

        if (response.status === 401 ||
            response.status === 403) {
          window.location.replace("/LoginUI/Main.html");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load student data.");
        }

        const data = await response.json();
        const student = data.student;

        $("welcome").textContent =
          "Welcome to MyPAWS";

        $("studentName").textContent =
          student.name || "Not available";

        $("programTitle").textContent =
          student.programTitle || "Not available";

        $("programCode").textContent =
          student.programCode || "Not available";

        const audits = student.degreeAudits || [];

        $("auditCount").textContent =
          String(audits.length);

        $("latestAudit").textContent = audits.length
          ? formatDate(audits[0].runDate)
          : "No reports available";

        const list = $("auditList");
        list.replaceChildren();

        if (audits.length === 0) {
          list.textContent = "No degree audits found.";
          return;
        }

        for (const audit of audits) {
          const item = document.createElement("div");
          item.className = "audit-item";

          const title = document.createElement("strong");
          title.textContent =
            audit.programTitle || "Degree Audit";

          const date = document.createElement("small");
          date.textContent =
            "Generated: " + formatDate(audit.runDate);

          const link = document.createElement("a");

      link.href = "/LoginUI/DegreeAudit.html?auditId=" + encodeURIComponent(audit.id);
      link.textContent = "View Full Audit";
      link.style.display = "inline-block";
      link.style.marginTop = "12px";
      link.style.color = "#0065BD";
      link.style.fontWeight = "600";

    item.append(title, date, link);
    list.appendChild(item);
        }

      } catch (error) {
        console.error(error);

        $("message").className = "error";
        $("message").textContent =
          "Unable to load your dashboard. Please try again.";
      }
    }

async function loadAcademicProgress() {
    try {
        const response = await fetch(
            "/api/student/academic-progress",
            {
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        if (response.status === 401 ||
            response.status === 403) {
            window.location.replace("/LoginUI/Main.html");
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load academic progress.");
        }

        const data = await response.json();
        const progress = data.progress;

        function displayValue(value) {
            return value === null || value === undefined
                ? "Not available"
                : String(value);
        }

        for (const field of ["cumulativeGPA", "csusbGPA", "majorGPA"]) {
            const value = progress[field];
            const target = $(field);
            target.textContent = typeof value === "number" && Number.isFinite(value)
                ? value.toFixed(3)
                : "Not available";
            const noteId = field + "Explanation";
            document.getElementById(noteId)?.remove();
            const explanation = progress.gpaExplanations?.[field];
            if (explanation) {
                const note = document.createElement("p");
                note.id = noteId;
                note.className = "muted";
                note.textContent = explanation;
                target.insertAdjacentElement("afterend", note);
                target.setAttribute("aria-describedby", noteId);
            } else {
                target.removeAttribute("aria-describedby");
            }
        }


        $("requiredUnits").textContent =
            displayValue(progress.requiredUnits);

        $("recordedUnits").textContent =
            displayValue(progress.recordedUnits);

        $("remainingUnits").textContent =
            displayValue(progress.remainingUnits);

    } catch (error) {
        console.error("Academic progress error:", error);

        for (const id of [
            "cumulativeGPA",
	    "csusbGPA",
    	    "majorGPA",
            "requiredUnits",
            "recordedUnits",
            "remainingUnits"
        ]) {
            $(id).textContent = "Unavailable";
        }
    }
}
async function loadRequirementOverview() {
  const container = document.getElementById("degreeProgressChart");

  if (!container) return;

  try {
    const response = await fetch("/api/student/audit-summary", {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Unable to load requirement statuses.");
    }

    const data = await response.json();
    const requirements = data.audit?.requirements || [];

    const counts = {
      C: 0,
      I: 0,
      N: 0,
      other: 0
    };

    for (const requirement of requirements) {
      const status = String(
        requirement.statusCode ?? ""
      ).trim().toUpperCase();

      if (status === "C" || status === "I" || status === "N") {
        counts[status]++;
      } else {
        counts.other++;
      }
    }

    const statuses = [
      { label: "Completed", count: counts.C, color: "#377B65" },
      { label: "Pending / In Progress", count: counts.I, color: "#E6B45E" },
      { label: "Not Satisfied", count: counts.N, color: "#C2CAD5" },
      { label: "Needs Verification", count: counts.other, color: "#8292A6" }
    ];

    container.replaceChildren();

    if (!requirements.length) {
      container.textContent = "No academic requirement records available.";
      return;
    }

    const total = requirements.length;

    const bar = document.createElement("div");
    bar.style.cssText =
      "display:flex;height:18px;border-radius:10px;" +
      "overflow:hidden;background:#E2E8F0;margin:18px 0;";

    for (const item of statuses) {
      if (item.count === 0) continue;

      const segment = document.createElement("div");
      segment.style.width = `${(item.count / total) * 100}%`;
      segment.style.background = item.color;
      segment.title = `${item.label}: ${item.count} records`;

      bar.appendChild(segment);
    }

    container.appendChild(bar);

    for (const item of statuses) {
      const row = document.createElement("p");
      row.style.cssText =
        "display:flex;align-items:center;gap:10px;margin:10px 0;";

      const dot = document.createElement("span");
      dot.style.cssText =
        `width:12px;height:12px;border-radius:3px;` +
        `background:${item.color};flex-shrink:0;`;

      const label = document.createElement("span");
      label.textContent = `${item.label}: ${item.count}`;

      row.append(dot, label);
      container.appendChild(row);
    }

    const totalLabel = document.createElement("p");
    totalLabel.className = "field-label";
    totalLabel.textContent =
      `${total} academic requirement records in this summary.`;

    container.appendChild(totalLabel);

  } catch (error) {
    console.error("Requirement overview error:", error);
    container.textContent = "Requirement overview unavailable.";
  }
}
    loadDashboard();
    loadAcademicProgress();
    loadRequirementOverview();
