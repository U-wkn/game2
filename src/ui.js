/**
 * UI表示管理、スキルボタン・状態連動、スコア・ハイスコア・フィーバー管理
 */

export class UIManager {
    constructor() {
        this.scoreEl = document.getElementById('score-val');
        this.highScoreEl = document.getElementById('high-score-val');
        this.comboEl = document.getElementById('combo-banner');
        this.feverBarEl = document.getElementById('fever-bar-fill');
        this.feverContainerEl = document.getElementById('fever-container');

        // スキルボタン
        this.btnRotate = document.getElementById('btn-rotate');
        this.btnHammer = document.getElementById('btn-hammer');
        this.btnReroll = document.getElementById('btn-reroll');

        // 回数/チャージ表示
        this.rotateCountEl = document.getElementById('rotate-count');
        this.hammerCountEl = document.getElementById('hammer-count');
        this.rerollCountEl = document.getElementById('reroll-count');

        // ゲームオーバーダイアログ
        this.gameOverOverlay = document.getElementById('game-over-modal');
        this.finalScoreEl = document.getElementById('final-score');
        this.btnRestart = document.getElementById('btn-restart');

        // モード案内
        this.statusTextEl = document.getElementById('status-text');

        this.highScore = parseInt(localStorage.getItem('block_blast_highscore') || '0', 10);
        this.updateHighScoreDisplay();
    }

    updateScore(score) {
        if (this.scoreEl) {
            this.scoreEl.innerText = score.toLocaleString();
        }
        if (score > this.highScore) {
            this.highScore = score;
            localStorage.setItem('block_blast_highscore', this.highScore.toString());
            this.updateHighScoreDisplay();
        }
    }

    updateHighScoreDisplay() {
        if (this.highScoreEl) {
            this.highScoreEl.innerText = this.highScore.toLocaleString();
        }
    }

    showCombo(comboCount) {
        if (!this.comboEl) return;
        if (comboCount > 1) {
            this.comboEl.innerText = `COMBO x${comboCount}!`;
            this.comboEl.classList.remove('hidden');
            this.comboEl.classList.add('pop-anim');
            setTimeout(() => {
                this.comboEl.classList.remove('pop-anim');
            }, 300);
        } else {
            this.comboEl.classList.add('hidden');
        }
    }

    hideCombo() {
        if (this.comboEl) this.comboEl.classList.add('hidden');
    }

    updateFeverBar(percent, isFeverActive) {
        if (this.feverBarEl) {
            this.feverBarEl.style.width = `${Math.min(100, percent)}%`;
        }
        if (this.feverContainerEl) {
            if (isFeverActive) {
                this.feverContainerEl.classList.add('fever-glowing');
            } else {
                this.feverContainerEl.classList.remove('fever-glowing');
            }
        }
    }

    updateSkillCounts(skills) {
        if (this.rotateCountEl) this.rotateCountEl.innerText = skills.rotate;
        if (this.hammerCountEl) this.hammerCountEl.innerText = skills.hammer;
        if (this.rerollCountEl) this.rerollCountEl.innerText = skills.reroll;

        if (this.btnRotate) this.btnRotate.disabled = skills.rotate <= 0;
        if (this.btnHammer) this.btnHammer.disabled = skills.hammer <= 0;
        if (this.btnReroll) this.btnReroll.disabled = skills.reroll <= 0;
    }

    setHammerActive(active) {
        if (this.btnHammer) {
            if (active) {
                this.btnHammer.classList.add('active-skill');
            } else {
                this.btnHammer.classList.remove('active-skill');
            }
        }
    }

    setStatusText(msg) {
        if (this.statusTextEl) {
            this.statusTextEl.innerText = msg;
        }
    }

    showGameOver(finalScore) {
        if (this.finalScoreEl) this.finalScoreEl.innerText = finalScore.toLocaleString();
        if (this.gameOverOverlay) this.gameOverOverlay.classList.remove('hidden');
    }

    hideGameOver() {
        if (this.gameOverOverlay) this.gameOverOverlay.classList.add('hidden');
    }
}
