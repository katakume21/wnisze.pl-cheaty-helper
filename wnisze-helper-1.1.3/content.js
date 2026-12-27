(() => {
    "use strict";

    if (window.__wniszeHelperInstalled) return;
    window.__wniszeHelperInstalled = true;

    const CONFIG = {
        panelId: "wnisze-helper",
        styleId: "wnisze-helper-styles",
        updateDebounceMs: 250,
        minTextLength: 15,
        maxTextLength: 220
    };

    const EXCLUDED_TEXT = [
        /im rzadsza odpowiedź/i,
        /tym więcej punktów/i,
        /^pytanie\s+\d+/i,
        /^twoja odpowiedź/i,
        /^celuj$/i,
        /^rzucaj$/i,
        /^szukaj w google$/i,
        /^kopiuj pytanie$/i
    ];

    const STYLES = `
        #${CONFIG.panelId} {
            position: fixed; right: 18px; bottom: 18px; z-index: 2147483647;
            width: min(360px, calc(100vw - 36px)); box-sizing: border-box;
            padding: 14px; color: #f4f6f8; background: #15191f;
            border: 1px solid #3b4653; border-radius: 12px;
            box-shadow: 0 8px 30px #0007; font: 13px/1.45 system-ui, sans-serif;
        }
        #${CONFIG.panelId} * { box-sizing: border-box; }
        #${CONFIG.panelId} .wh-header { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
        #${CONFIG.panelId} .wh-status, #${CONFIG.panelId} .wh-note { color:#aab5c1; font-size:11px; }
        #${CONFIG.panelId} .wh-question { max-height:130px; overflow:auto; margin:8px 0 12px; white-space:pre-wrap; overflow-wrap:anywhere; }
        #${CONFIG.panelId} button { padding:8px 10px; border:0; border-radius:7px; cursor:pointer; font-weight:600; }
        #${CONFIG.panelId} .wh-search { color:#17200e; background:#b8f36b; }
        #${CONFIG.panelId} .wh-copy, #${CONFIG.panelId} .wh-close { color:white; background:#303944; }
        #${CONFIG.panelId} .wh-close { padding:4px 8px; }
    `;

    let currentQuestion = "";
    let lastDisplayedQuestion = "";
    let observer;
    let updateScheduled = false;

    function isVisible(element) {
        if (!element || !element.getClientRects().length) return false;
        const style = getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
    }

    function getText(element) {
        return (element.innerText || element.textContent || "").trim().replace(/\s+/g, " ");
    }

    function isExcluded(text) {
        return EXCLUDED_TEXT.some(pattern => pattern.test(text));
    }

    function isQuestionCandidate(element, panel) {
        if (panel.contains(element) || !isVisible(element)) return false;
        if (element.children.length > 2) return false;

        const text = getText(element);
        if (text.length < CONFIG.minTextLength || text.length > CONFIG.maxTextLength || isExcluded(text)) {
            return false;
        }

        // Skip form controls and elements that belong to the extension itself.
        if (["INPUT", "TEXTAREA", "BUTTON", "LABEL"].includes(element.tagName)) return false;

        const rect = element.getBoundingClientRect();
        if (rect.width < 100 || rect.width > window.innerWidth * 0.95) return false;

        const style = getComputedStyle(element);
        const fontSize = parseFloat(style.fontSize) || 0;
        const fontWeight = parseInt(style.fontWeight, 10) || 400;

        // Both game modes render the actual prompt as prominent text.
        // Small helper copy and instructions are deliberately filtered out.
        if (fontSize < 16 || fontWeight < 550) return false;

        return { text, rect, fontSize, fontWeight };
    }

    function findQuestion(panel) {
        const candidates = [];
        document.querySelectorAll("h1,h2,h3,p,span,div,[role='heading'],[class*='question' i],[data-testid*='question' i]")
            .forEach(element => {
                const candidate = isQuestionCandidate(element, panel);
                if (!candidate) return;

                const { text, rect, fontSize, fontWeight } = candidate;
                const centerDistance = Math.abs((rect.left + rect.width / 2) - window.innerWidth / 2);
                const verticalDistance = Math.abs(rect.top - window.innerHeight * 0.2);

                // Prefer prominent text near the top/center of the game viewport.
                const score =
                    fontSize * 4 +
                    Math.min(fontWeight, 900) / 100 -
                    centerDistance / Math.max(window.innerWidth, 1) * 20 -
                    verticalDistance / Math.max(window.innerHeight, 1) * 10;

                candidates.push({ text, score, area: rect.width * rect.height });
            });

        candidates.sort((a, b) => b.score - a.score || a.area - b.area);
        return candidates[0]?.text || "";
    }

    function createPanel() {
        const styleElement = document.createElement("style");
        styleElement.id = CONFIG.styleId;
        styleElement.textContent = STYLES;
        document.documentElement.appendChild(styleElement);

        const panel = document.createElement("section");
        panel.id = CONFIG.panelId;
        panel.innerHTML = `
            <div class="wh-header">
                <div>
                    <strong>Wnisze – pomocnik 1.1.3</strong>
                    <div class="wh-status">Szukam pytania…</div>
                </div>
                <button class="wh-close" type="button" aria-label="Zamknij">×</button>
            </div>
            <div class="wh-question">Nie wykryto pytania.</div>
            <button class="wh-search" type="button">Szukaj w Google</button>
            <button class="wh-copy" type="button">Kopiuj pytanie</button>
            <div class="wh-note">Singleplayer i multiplayer „Gorący ziemniak”.</div>
        `;
        document.documentElement.appendChild(panel);
        return { panel, styleElement };
    }

    function setStatus(panel, message) {
        panel.querySelector(".wh-status").textContent = message;
    }

    function updatePanel(panel) {
        if (!panel.isConnected) return;

        const question = findQuestion(panel);
        currentQuestion = question;

        if (question) {
            if (question !== lastDisplayedQuestion) {
                panel.querySelector(".wh-question").textContent = question;
                lastDisplayedQuestion = question;
            }
            setStatus(panel, "Wykryto pytanie");
        } else {
            setStatus(panel, "Czekam na pytanie…");
        }
    }

    function openSearch(panel) {
        if (!currentQuestion) {
            setStatus(panel, "Brak pytania do wyszukania");
            return;
        }
        const query = encodeURIComponent(currentQuestion + " postaraj sie odpowiedzieć jak najbardziej niszowo i podaj tylko 5 odpowiedzi od najbardziej niszowej do najbardziej oczywistej w tabeli");
        window.open(`https://www.google.com/search?q=${query}`, "_blank", "noopener");
    }

    async function copyQuestion(panel) {
        if (!currentQuestion) {
            setStatus(panel, "Brak pytania do skopiowania");
            return;
        }
        try {
            await navigator.clipboard.writeText(currentQuestion);
            setStatus(panel, "Skopiowano pytanie");
        } catch {
            setStatus(panel, "Nie udało się skopiować");
        }
    }

    function startObserver(panel) {
        observer = new MutationObserver(records => {
            if (records.every(record => panel.contains(record.target) || record.target === panel) || updateScheduled) {
                return;
            }
            updateScheduled = true;
            setTimeout(() => {
                updateScheduled = false;
                updatePanel(panel);
            }, CONFIG.updateDebounceMs);
        });

        observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            characterData: true
        });
    }

    function initialize() {
        const { panel, styleElement } = createPanel();

        panel.querySelector(".wh-search").addEventListener("click", () => openSearch(panel));
        panel.querySelector(".wh-copy").addEventListener("click", () => copyQuestion(panel));
        panel.querySelector(".wh-close").addEventListener("click", () => {
            observer?.disconnect();
            panel.remove();
            styleElement.remove();
            window.__wniszeHelperInstalled = false;
        });

        startObserver(panel);
        updatePanel(panel);
    }

    initialize();
})();