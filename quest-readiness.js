(function () {
  "use strict";

  const STYLE_ID = "quest-readiness-styles";
  const MODAL_ID = "questReadinessModal";

  function text(value) {
    return value === null || value === undefined ? "" : String(value).trim();
  }

  function hasText(value) {
    return text(value).length > 0;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .qr-modal{position:fixed;inset:0;z-index:140;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.88);backdrop-filter:blur(5px)}
      .qr-modal.open{display:flex}
      .qr-dialog{width:min(760px,100%);max-height:min(820px,calc(100dvh - 40px));display:flex;flex-direction:column;border:1px solid #9f824d;border-radius:22px;background:#0a0a09;box-shadow:0 24px 70px rgba(0,0,0,.65);overflow:hidden}
      .qr-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:22px 24px 18px;border-bottom:1px solid rgba(215,179,106,.22)}
      .qr-header h2{margin:0;color:#f1dfb9;font-family:"Cormorant Garamond",Georgia,serif;font-size:30px;letter-spacing:3px}
      .qr-close{width:auto!important;min-height:42px!important;padding:0 16px!important;font-size:17px!important}
      .qr-body{overflow-y:auto;padding:20px 24px 24px}
      .qr-status{border:1px solid #9f824d;border-radius:16px;padding:16px 18px;margin-bottom:18px;text-align:center;font-size:24px;letter-spacing:2px}
      .qr-status.ready{color:#efc978;box-shadow:0 0 18px rgba(215,179,106,.14)}
      .qr-status.not-ready{color:#dcb0a8;border-color:#a66f65}
      .qr-summary{margin:0 0 18px;color:#d7c49b;text-align:center;font-size:17px}
      .qr-errors{display:grid;gap:10px}
      .qr-error{border-left:3px solid #a66f65;border-radius:10px;background:rgba(255,255,255,.025);padding:12px 14px;color:#f2eee5}
      .qr-error-location{display:block;color:#efc978;font-size:16px;margin-bottom:3px}
      .qr-error-message{color:#ddd4c5;font-size:16px}
      .qr-empty{border:1px solid rgba(215,179,106,.22);border-radius:14px;padding:18px;text-align:center;color:#d7c49b}
      @media(max-width:700px){
        .qr-modal{padding:0}
        .qr-dialog{width:100%;height:100dvh;max-height:100dvh;border-radius:0}
        .qr-header{padding:14px 16px}
        .qr-header h2{font-size:23px}
        .qr-body{padding:16px}
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    addStyles();
    let modal = document.getElementById(MODAL_ID);
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.className = "qr-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "qrTitle");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = `
      <div class="qr-dialog">
        <div class="qr-header">
          <h2 id="qrTitle">ГОТОВНОСТЬ КВЕСТА</h2>
          <button class="gold-button qr-close" type="button" id="qrClose">ЗАКРЫТЬ</button>
        </div>
        <div class="qr-body" id="qrBody"></div>
      </div>`;
    document.body.appendChild(modal);
    modal.querySelector("#qrClose").addEventListener("click", closeModal);
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal();
    });
    return modal;
  }

  function closeModal() {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  function getField(stage, camel, snake) {
    return stage[camel] !== undefined ? stage[camel] : stage[snake];
  }

  function effectivePassword(stage) {
    const explicit = getField(stage, "newPassword", "new_password");
    if (hasText(explicit)) return explicit;
    const passwordInput = getField(stage, "passwordInput", "password_input");
    if (hasText(passwordInput)) return passwordInput;
    const password = getField(stage, "password", "password");
    if (hasText(password)) return password;
    const existing = getField(stage, "existingPassword", "existing_password");
    return hasText(existing) ? existing : "";
  }

  function normalizeStages(stages) {
    if (!Array.isArray(stages)) return [];
    return stages.map(function (stage, index) {
      const stageNumber = getField(stage, "stageNumber", "stage_number") || index + 1;
      return {
        stageNumber: Number(stageNumber) || index + 1,
        title: getField(stage, "title", "title"),
        riddleText: getField(stage, "riddleText", "riddle_text") ||
          getField(stage, "puzzle", "puzzle"),
        successText: getField(stage, "successText", "success_text") ||
          getField(stage, "successMessage", "success_message"),
        password: effectivePassword(stage)
      };
    });
  }

  function normalizeFinal(finalData) {
    finalData = finalData || {};
    let digits = getField(finalData, "digits", "final_digits");
    if (typeof digits === "string") {
      try {
        digits = JSON.parse(digits);
      } catch (error) {
        digits = digits.split(/[,|]/);
      }
    }
    return {
      digits: Array.isArray(digits) ? digits : [],
      answer: getField(finalData, "finalAnswer", "final_answer") ||
        getField(finalData, "answer", "answer")
    };
  }

  function checkReadiness(stages, finalData) {
    const normalizedStages = normalizeStages(stages);
    const normalizedFinal = normalizeFinal(finalData);
    const errors = [];

    if (normalizedStages.length !== 6) {
      errors.push({
        location: "Этапы",
        field: "Количество этапов",
        message: "Должно быть ровно 6 этапов."
      });
    }

    for (let index = 0; index < 6; index++) {
      const stage = normalizedStages[index];
      const number = index + 1;
      if (!stage) {
        errors.push({ location: "Этап " + number, field: "Этап", message: "Этап отсутствует." });
        continue;
      }

      if (!hasText(stage.title)) {
        errors.push({ location: "Этап " + number, field: "Название", message: "Название не заполнено." });
      }
      if (!hasText(stage.riddleText)) {
        errors.push({ location: "Этап " + number, field: "Текст загадки", message: "Текст загадки не заполнен." });
      }
      if (!hasText(stage.password)) {
        errors.push({ location: "Этап " + number, field: "Пароль", message: "Пароль не заполнен." });
      }
      if (!hasText(stage.successText)) {
        errors.push({ location: "Этап " + number, field: "Сообщение об успехе", message: "Сообщение об успехе не заполнено." });
      }
    }

    if (normalizedFinal.digits.length !== 6) {
      errors.push({
        location: "ФИНАЛ",
        field: "Шесть цифр",
        message: "Нужно заполнить ровно 6 цифр."
      });
    } else {
      normalizedFinal.digits.forEach(function (digit, index) {
        if (!/^\d$/.test(text(digit))) {
          errors.push({
            location: "ФИНАЛ",
            field: "Цифра " + (index + 1),
            message: "Поле должно содержать одну цифру."
          });
        }
      });
    }

    if (!hasText(normalizedFinal.answer)) {
      errors.push({
        location: "ФИНАЛ",
        field: "Финальный ответ",
        message: "Финальный ответ не заполнен."
      });
    }

    return {
      ready: errors.length === 0,
      errors: errors
    };
  }

  function collectEditorData() {
    const root = document.getElementById("creatorEditor");
    if (!root) return null;

    const stages = [];
    for (let number = 1; number <= 6; number++) {
      const stageData = window.creatorReadinessStageData &&
        window.creatorReadinessStageData(number);
      if (stageData) {
        stages.push(stageData);
        continue;
      }
      stages.push({
        stageNumber: number,
        title: "",
        riddleText: "",
        successText: "",
        password: ""
      });
    }

    const finalData = window.creatorReadinessFinalData &&
      window.creatorReadinessFinalData();
    if (finalData) return { stages: stages, final: finalData };

    return null;
  }

  function showResult(result) {
    const modal = ensureModal();
    const body = modal.querySelector("#qrBody");
    const ready = Boolean(result && result.ready);
    const errors = result && Array.isArray(result.errors) ? result.errors : [];

    body.innerHTML = `
      <div class="qr-status ${ready ? "ready" : "not-ready"}">
        ${ready ? "КВЕСТ ГОТОВ К ЗАПУСКУ" : "КВЕСТ ЕЩЁ НЕ ГОТОВ"}
      </div>
      <p class="qr-summary">${ready ? "Все обязательные поля заполнены." : "Найдено ошибок: " + errors.length}</p>
      ${ready
        ? '<div class="qr-empty">Проверка обязательных полей пройдена.</div>'
        : '<div class="qr-errors">' + errors.map(function (error) {
          return '<div class="qr-error">' +
            '<span class="qr-error-location">' + escapeHtml(error.location) + ' · ' + escapeHtml(error.field) + '</span>' +
            '<span class="qr-error-message">' + escapeHtml(error.message) + '</span>' +
            '</div>';
        }).join("") + '</div>'}`;

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function runQuestReadiness(stages, finalData) {
    let suppliedStages = stages;
    let suppliedFinal = finalData;

    if (suppliedStages === undefined && suppliedFinal === undefined) {
      const editorData = collectEditorData();
      if (editorData) {
        suppliedStages = editorData.stages;
        suppliedFinal = editorData.final;
      }
    }

    if (suppliedStages === undefined || suppliedFinal === undefined) {
      showResult({
        ready: false,
        errors: [{
          location: "Панель",
          field: "Данные",
          message: "Не переданы данные этапов и финала."
        }]
      });
      return {
        ready: false,
        errors: [{
          location: "Панель",
          field: "Данные",
          message: "Не переданы данные этапов и финала."
        }]
      };
    }

    const result = checkReadiness(suppliedStages, suppliedFinal);
    showResult(result);
    return result;
  }

  window.checkQuestReadiness = runQuestReadiness;
  window.runQuestReadiness = runQuestReadiness;
  window.closeQuestReadiness = closeModal;
})();
