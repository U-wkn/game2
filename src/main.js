/**
 * ゲームエントリーポイント＆メインループ・レンダラー・イベント処理
 */

import { Board, BOARD_SIZE } from './board.js';
import { Piece } from './piece.js';
import { EffectManager } from './particle.js';
import { soundManager } from './audio.js';
import { UIManager } from './ui.js';

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.board = new Board();
        this.effects = new EffectManager();
        this.ui = new UIManager();

        this.score = 0;
        this.combo = 0;
        this.feverGauge = 0; // 0 ~ 100
        this.isFeverMode = false;
        this.feverTimer = 0;

        // スキル所持数
        this.skills = {
            rotate: 3,
            hammer: 2,
            reroll: 2
        };
        this.hammerMode = false;

        // 手札のピース（3個）
        this.handPieces = [null, null, null];
        this.selectedPieceIndex = null;

        // ドラッグ用
        this.isDragging = false;
        this.dragPieceIndex = null;
        this.dragOffset = { x: 0, y: 0 };
        this.mousePos = { x: 0, y: 0 };

        // キャンバスサイズ関連
        this.cellSize = 55;
        this.boardOffsetX = 0;
        this.boardOffsetY = 0;
        this.handRects = []; // 手札描画領域

        this.isGameOver = false;

        this.init();
    }

    init() {
        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.setupEvents();
        this.restartGame();
        this.loop();
    }

    resize() {
        const container = this.canvas.parentElement;
        if (!container) return;

        const availableWidth = Math.min(container.clientWidth || window.innerWidth, 560);
        const availableHeight = container.clientHeight || (window.innerHeight - 150);

        // 手札領域の必要高度（手札スロット）
        const handHeight = 135;
        const gapBetweenBoardAndHand = 15;
        const topMargin = 10;

        // セルサイズ動的計算（横幅と縦幅の利用可能範囲から算出）
        const maxCellByW = Math.floor((availableWidth - 24) / BOARD_SIZE);
        const maxCellByH = Math.floor((availableHeight - handHeight - gapBetweenBoardAndHand - topMargin - 10) / BOARD_SIZE);

        this.cellSize = Math.max(22, Math.min(maxCellByW, maxCellByH, 58));

        const boardW = this.cellSize * BOARD_SIZE;
        const boardH = this.cellSize * BOARD_SIZE;

        const totalNeededHeight = boardH + handHeight + gapBetweenBoardAndHand + topMargin;

        this.canvas.width = availableWidth;
        this.canvas.height = Math.max(availableHeight, totalNeededHeight);

        this.boardOffsetX = Math.floor((availableWidth - boardW) / 2);
        this.boardOffsetY = topMargin;

        // 手札配置エリア計算
        const handY = this.boardOffsetY + boardH + gapBetweenBoardAndHand;
        const handSlotWidth = availableWidth / 3;
        this.handRects = [
            { x: 0, y: handY, width: handSlotWidth, height: handHeight },
            { x: handSlotWidth, y: handY, width: handSlotWidth, height: handHeight },
            { x: handSlotWidth * 2, y: handY, width: handSlotWidth, height: handHeight }
        ];
    }

    restartGame() {
        this.board.reset();
        this.score = 0;
        this.combo = 0;
        this.feverGauge = 0;
        this.isFeverMode = false;
        this.feverTimer = 0;
        this.isGameOver = false;

        this.skills = { rotate: 3, hammer: 2, reroll: 2 };
        this.hammerMode = false;

        this.ui.updateScore(0);
        this.ui.updateFeverBar(0, false);
        this.ui.updateSkillCounts(this.skills);
        this.ui.setHammerActive(false);
        this.ui.setStatusText('ピースをドラッグして盤面に置いてね！');
        this.ui.hideGameOver();
        this.ui.hideCombo();

        this.replenishHand();
    }

    replenishHand() {
        for (let i = 0; i < 3; i++) {
            this.handPieces[i] = Piece.generateRandom(this.isFeverMode);
        }

        // ゲームオーバーチェック
        if (!this.board.hasAnyValidMove(this.handPieces)) {
            this.triggerGameOver();
        }
    }

    triggerGameOver() {
        this.isGameOver = true;
        soundManager.playGameOver();
        this.ui.showGameOver(this.score);
    }

    // スキル処理
    useRotateSkill() {
        if (this.skills.rotate <= 0 || this.isGameOver) return;
        soundManager.playSkill();
        this.skills.rotate--;
        this.ui.updateSkillCounts(this.skills);

        // 全手札ピースを回転！
        this.handPieces.forEach(p => {
            if (p) p.rotate();
        });
        this.ui.setStatusText('手札のピースを回転しました！');
    }

    useHammerSkill() {
        if (this.skills.hammer <= 0 || this.isGameOver) return;
        this.hammerMode = !this.hammerMode;
        this.ui.setHammerActive(this.hammerMode);

        if (this.hammerMode) {
            this.ui.setStatusText('破壊したい盤面の1マスをクリックしてください 🔨');
        } else {
            this.ui.setStatusText('ハンマーモードを解除しました');
        }
    }

    useRerollSkill() {
        if (this.skills.reroll <= 0 || this.isGameOver) return;
        soundManager.playSkill();
        this.skills.reroll--;
        this.ui.updateSkillCounts(this.skills);
        this.replenishHand();
        this.ui.setStatusText('ピースを引き直しました 🎲');
    }

    setupEvents() {
        // UIボタンバインド
        this.ui.btnRotate.addEventListener('click', () => this.useRotateSkill());
        this.ui.btnHammer.addEventListener('click', () => this.useHammerSkill());
        this.ui.btnReroll.addEventListener('click', () => this.useRerollSkill());
        this.ui.btnRestart.addEventListener('click', () => this.restartGame());

        // ポインターイベント（マウス・タッチ共通）
        this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
        this.canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    }

    getCanvasPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    onPointerDown(e) {
        if (this.isGameOver) return;
        soundManager.init();

        const pos = this.getCanvasPos(e);
        this.mousePos = pos;

        // ハンマーモード時のクリック処理
        if (this.hammerMode) {
            const gridPos = this.posToGrid(pos.x, pos.y);
            if (gridPos) {
                const destroyed = this.board.destroySingleCell(gridPos.r, gridPos.c);
                if (destroyed) {
                    soundManager.playBomb();
                    this.effects.createExplosionParticles(
                        this.boardOffsetX + gridPos.c * this.cellSize + this.cellSize / 2,
                        this.boardOffsetY + gridPos.r * this.cellSize + this.cellSize / 2,
                        '#ff2244'
                    );
                    this.effects.addShake(6, 10);
                    this.skills.hammer--;
                    this.ui.updateSkillCounts(this.skills);
                    this.ui.setStatusText('ブロックを破壊しました！');
                }
            }
            this.hammerMode = false;
            this.ui.setHammerActive(false);
            return;
        }

        // 手札の選択チェック
        for (let i = 0; i < 3; i++) {
            const piece = this.handPieces[i];
            if (!piece) continue;

            const rect = this.handRects[i];
            if (pos.x >= rect.x && pos.x <= rect.x + rect.width &&
                pos.y >= rect.y && pos.y <= rect.y + rect.height) {
                
                this.isDragging = true;
                this.dragPieceIndex = i;
                this.dragOffset = {
                    x: pos.x - (rect.x + rect.width / 2),
                    y: pos.y - (rect.y + rect.height / 2)
                };
                break;
            }
        }
    }

    onPointerMove(e) {
        this.mousePos = this.getCanvasPos(e);
    }

    onPointerUp(e) {
        if (!this.isDragging || this.dragPieceIndex === null) return;

        const piece = this.handPieces[this.dragPieceIndex];
        const gridPos = this.getHoverGridPos(this.mousePos, piece);

        if (gridPos && this.board.canPlace(piece, gridPos.r, gridPos.c)) {
            // ピース配置成功！
            const placedBlocks = this.board.placePiece(piece, gridPos.r, gridPos.c);
            this.handPieces[this.dragPieceIndex] = null;
            soundManager.playPlace();

            this.score += placedBlocks * 10;
            this.ui.updateScore(this.score);

            // ライン完成チェック
            const { rows, cols } = this.board.checkCompletedLines();
            if (rows.length > 0 || cols.length > 0) {
                this.combo++;
                soundManager.playClear(this.combo);

                // 消去実行
                const clearResult = this.board.clearLines(rows, cols, this.effects, soundManager);
                const clearedCount = clearResult.clearedBlocks;

                // スコア計算
                const multiLineBonus = (rows.length + cols.length);
                let lineScore = clearedCount * 20 * multiLineBonus * this.combo;

                if (this.isFeverMode) lineScore *= 2; // フィーバー中スコア2倍

                this.score += lineScore;
                this.ui.updateScore(this.score);

                // コンボ＆エフェクト
                this.ui.showCombo(this.combo);
                this.effects.addShake(6 + multiLineBonus * 2, 12);
                this.effects.addText(
                    `+${lineScore}${this.combo > 1 ? ` (${this.combo} COMBO)` : ''}`,
                    this.mousePos.x, this.mousePos.y - 40,
                    '#ffff00', 26
                );

                // フィーバーゲージ蓄積
                this.feverGauge = Math.min(100, this.feverGauge + 15 * multiLineBonus + clearResult.gemCount * 20);
                if (this.feverGauge >= 100 && !this.isFeverMode) {
                    this.activateFeverMode();
                }
            } else {
                this.combo = 0;
                this.ui.hideCombo();
            }

            // 手札が全消費されたら新しい3個を補給
            if (this.handPieces.every(p => p === null)) {
                this.replenishHand();
            } else {
                // 手札が残っていても配置不能になったか判定
                if (!this.board.hasAnyValidMove(this.handPieces)) {
                    this.triggerGameOver();
                }
            }
        }

        this.isDragging = false;
        this.dragPieceIndex = null;
    }

    activateFeverMode() {
        this.isFeverMode = true;
        this.feverTimer = 400; // 約7秒
        soundManager.playFever();
        this.effects.addText('FEVER TIME!! 🔥', this.canvas.width / 2, this.boardOffsetY + 200, '#ff0055', 40);
        this.effects.addShake(12, 20);
    }

    posToGrid(x, y) {
        const c = Math.floor((x - this.boardOffsetX) / this.cellSize);
        const r = Math.floor((y - this.boardOffsetY) / this.cellSize);
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
            return { r, c };
        }
        return null;
    }

    getHoverGridPos(mousePos, piece) {
        // ドラッグ中のピースの左上セル位置を推測
        const pieceW = piece.shape[0].length * this.cellSize;
        const pieceH = piece.shape.length * this.cellSize;

        const targetX = mousePos.x - pieceW / 2;
        const targetY = mousePos.y - pieceH / 2 - 50; // 指で隠れないように少し上オフセット

        const c = Math.round((targetX - this.boardOffsetX) / this.cellSize);
        const r = Math.round((targetY - this.boardOffsetY) / this.cellSize);

        return { r, c };
    }

    // ゲーム更新 loop
    update() {
        this.effects.update();

        // フィーバーモードタイマー減衰
        if (this.isFeverMode) {
            this.feverTimer--;
            this.feverGauge = (this.feverTimer / 400) * 100;
            this.ui.updateFeverBar(this.feverGauge, true);

            if (this.feverTimer <= 0) {
                this.isFeverMode = false;
                this.feverGauge = 0;
                this.ui.updateFeverBar(0, false);
                this.ui.setStatusText('フィーバータイム終了！');
            }
        } else {
            this.ui.updateFeverBar(this.feverGauge, false);
        }
    }

    // 描画メイン処理
    render() {
        const shake = this.effects.getShakeOffset();
        this.ctx.save();
        this.ctx.translate(shake.x, shake.y);

        // 背景クリア
        this.ctx.clearRect(-20, -20, this.canvas.width + 40, this.canvas.height + 40);

        // フィーバー時のグロー背景
        if (this.isFeverMode) {
            const grad = this.ctx.createRadialGradient(
                this.canvas.width / 2, this.canvas.height / 2, 50,
                this.canvas.width / 2, this.canvas.height / 2, 400
            );
            grad.addColorStop(0, 'rgba(255, 0, 100, 0.15)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            this.ctx.fillStyle = grad;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // 盤面グリッド枠＆背景の描画
        this.drawBoardGrid();

        // 配置済みブロックの描画
        this.drawBoardBlocks();

        // ドラッグ中ピースのプレビュー（ゴースト表示）
        if (this.isDragging && this.dragPieceIndex !== null) {
            const piece = this.handPieces[this.dragPieceIndex];
            const hoverPos = this.getHoverGridPos(this.mousePos, piece);
            if (hoverPos) {
                const canPlace = this.board.canPlace(piece, hoverPos.r, hoverPos.c);
                this.drawPieceGhost(piece, hoverPos.r, hoverPos.c, canPlace);
            }
        }

        // 手札ピースの描画
        this.drawHandPieces();

        // パーティクル＆エフェクト描画
        this.effects.draw(this.ctx);

        // ドラッグ中ピース自体のマウス追従描画
        if (this.isDragging && this.dragPieceIndex !== null) {
            const piece = this.handPieces[this.dragPieceIndex];
            const pieceW = piece.shape[0].length * this.cellSize;
            const pieceH = piece.shape.length * this.cellSize;
            const drawX = this.mousePos.x - pieceW / 2;
            const drawY = this.mousePos.y - pieceH / 2 - 50;

            this.drawPieceMatrix(piece, drawX, drawY, this.cellSize, 1.0);
        }

        this.ctx.restore();
    }

    drawBoardGrid() {
        this.ctx.save();
        this.ctx.fillStyle = '#121526';
        this.ctx.shadowColor = '#000000';
        this.ctx.shadowBlur = 15;
        this.ctx.fillRect(
            this.boardOffsetX - 6,
            this.boardOffsetY - 6,
            this.cellSize * BOARD_SIZE + 12,
            this.cellSize * BOARD_SIZE + 12
        );

        // グリッド線とマス目のバックグラウンド
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const x = this.boardOffsetX + c * this.cellSize;
                const y = this.boardOffsetY + r * this.cellSize;

                this.ctx.fillStyle = '#1e2238';
                this.ctx.strokeStyle = '#2d3352';
                this.ctx.lineWidth = 1;

                this.ctx.fillRect(x + 2, y + 2, this.cellSize - 4, this.cellSize - 4);
                this.ctx.strokeRect(x + 2, y + 2, this.cellSize - 4, this.cellSize - 4);
            }
        }
        this.ctx.restore();
    }

    drawBoardBlocks() {
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const cell = this.board.grid[r][c];
                if (cell !== null) {
                    const x = this.boardOffsetX + c * this.cellSize;
                    const y = this.boardOffsetY + r * this.cellSize;
                    this.drawBlockCell(x, y, this.cellSize, cell.color, cell.special, cell.iceHp);
                }
            }
        }
    }

    drawPieceGhost(piece, startRow, startCol, canPlace) {
        const rows = piece.shape.length;
        const cols = piece.shape[0].length;

        this.ctx.save();
        this.ctx.globalAlpha = canPlace ? 0.35 : 0.15;
        const ghostColor = canPlace ? piece.color : '#ff0033';

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c] === 1) {
                    const boardR = startRow + r;
                    const boardC = startCol + c;

                    if (boardR >= 0 && boardR < BOARD_SIZE && boardC >= 0 && boardC < BOARD_SIZE) {
                        const x = this.boardOffsetX + boardC * this.cellSize;
                        const y = this.boardOffsetY + boardR * this.cellSize;
                        this.drawBlockCell(x, y, this.cellSize, ghostColor, piece.specials[r][c]);
                    }
                }
            }
        }
        this.ctx.restore();
    }

    drawHandPieces() {
        for (let i = 0; i < 3; i++) {
            if (this.isDragging && this.dragPieceIndex === i) continue; // ドラッグ中手札は隠す

            const piece = this.handPieces[i];
            if (!piece) continue;

            const rect = this.handRects[i];
            const cols = piece.shape[0].length;
            const rows = piece.shape.length;

            // 手札枠に完全に収まるミニセルサイズ
            const miniCell = Math.min(
                24,
                (rect.width - 12) / cols,
                (rect.height - 12) / rows
            );
            const pieceW = cols * miniCell;
            const pieceH = rows * miniCell;

            const startX = rect.x + (rect.width - pieceW) / 2;
            const startY = rect.y + (rect.height - pieceH) / 2;

            this.drawPieceMatrix(piece, startX, startY, miniCell, 0.95);
        }
    }

    drawPieceMatrix(piece, x, y, cellSize, alpha = 1.0) {
        const rows = piece.shape.length;
        const cols = piece.shape[0].length;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c] === 1) {
                    const bx = x + c * cellSize;
                    const by = y + r * cellSize;
                    this.drawBlockCell(bx, by, cellSize, piece.color, piece.specials[r][c], 1, alpha);
                }
            }
        }
    }

    // 個別ブロック描画（リッチなグラデーション＋アイコンアイコン演出）
    drawBlockCell(x, y, size, color, special = null, iceHp = 1, alpha = 1.0) {
        this.ctx.save();
        this.ctx.globalAlpha = alpha;

        const p = 3; // 内側パディング
        const rx = x + p;
        const ry = y + p;
        const rw = size - p * 2;
        const rh = size - p * 2;
        const radius = 6;

        // グラデーションの作成
        const grad = this.ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        grad.addColorStop(0, color);
        grad.addColorStop(1, this.adjustColor(color, -40));

        this.ctx.fillStyle = grad;
        this.ctx.shadowColor = color;
        this.ctx.shadowBlur = 8;

        // 角丸ブロック
        this.ctx.beginPath();
        this.ctx.roundRect(rx, ry, rw, rh, radius);
        this.ctx.fill();

        // 表面の立体感光沢ハイライト
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        this.ctx.beginPath();
        this.ctx.roundRect(rx + 2, ry + 2, rw - 4, rh / 2.5, [radius - 2, radius - 2, 0, 0]);
        this.ctx.fill();

        // 特殊エレメントアイコン描画
        if (special) {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = `bold ${Math.floor(size * 0.45)}px sans-serif`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            const cx = rx + rw / 2;
            const cy = ry + rh / 2;

            if (special === 'bomb') {
                this.ctx.fillText('💣', cx, cy);
            } else if (special === 'lightning') {
                this.ctx.fillText('⚡', cx, cy);
            } else if (special === 'ice') {
                this.ctx.fillText(iceHp === 2 ? '🧊' : '❄️', cx, cy);
            } else if (special === 'gem') {
                this.ctx.fillText('💎', cx, cy);
            }
        }

        this.ctx.restore();
    }

    adjustColor(hex, amount) {
        let usePound = false;
        if (hex[0] === "#") {
            hex = hex.slice(1);
            usePound = true;
        }
        let num = parseInt(hex, 16);
        let r = (num >> 16) + amount;
        if (r > 255) r = 255; else if (r < 0) r = 0;
        let b = ((num >> 8) & 0x00FF) + amount;
        if (b > 255) b = 255; else if (b < 0) b = 0;
        let g = (num & 0x0000FF) + amount;
        if (g > 255) g = 255; else if (g < 0) g = 0;
        return (usePound ? "#" : "") + (g | (b << 8) | (r << 16)).toString(16).padStart(6, '0');
    }

    loop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.loop());
    }
}

// ゲーム起動
window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
