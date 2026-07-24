/**
 * 8x8 盤面のロジック・ブロック消去・コンボ・特殊効果
 */

export const BOARD_SIZE = 8;

export class Board {
    constructor() {
        this.size = BOARD_SIZE;
        this.grid = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
    }

    reset() {
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                this.grid[r][c] = null;
            }
        }
    }

    // 指定位置(startRow, startCol)にピースが配置可能かチェック
    canPlace(piece, startRow, startCol) {
        const rows = piece.shape.length;
        const cols = piece.shape[0].length;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c] === 1) {
                    const boardR = startRow + r;
                    const boardC = startCol + c;

                    // 枠外チェック
                    if (boardR < 0 || boardR >= BOARD_SIZE || boardC < 0 || boardC >= BOARD_SIZE) {
                        return false;
                    }
                    // すでにブロックが存在するかチェック
                    if (this.grid[boardR][boardC] !== null) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    // ピースを配置する
    placePiece(piece, startRow, startCol) {
        const rows = piece.shape.length;
        const cols = piece.shape[0].length;
        let placedBlockCount = 0;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c] === 1) {
                    const boardR = startRow + r;
                    const boardC = startCol + c;
                    const specialType = piece.specials[r][c];

                    this.grid[boardR][boardC] = {
                        color: piece.color,
                        special: specialType,
                        iceHp: specialType === 'ice' ? 2 : 1
                    };
                    placedBlockCount++;
                }
            }
        }

        return placedBlockCount;
    }

    // 完成した行・列を判定
    checkCompletedLines() {
        const completedRows = [];
        const completedCols = [];

        // 行チェック
        for (let r = 0; r < BOARD_SIZE; r++) {
            let isFull = true;
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (this.grid[r][c] === null) {
                    isFull = false;
                    break;
                }
            }
            if (isFull) completedRows.push(r);
        }

        // 列チェック
        for (let c = 0; c < BOARD_SIZE; c++) {
            let isFull = true;
            for (let r = 0; r < BOARD_SIZE; r++) {
                if (this.grid[r][c] === null) {
                    isFull = false;
                    break;
                }
            }
            if (isFull) completedCols.push(c);
        }

        return { rows: completedRows, cols: completedCols };
    }

    // ライン消去処理（特殊エレメントのコンボ連鎖対応）
    clearLines(completedRows, completedCols, effectManager, soundManager) {
        if (completedRows.length === 0 && completedCols.length === 0) {
            return { clearedBlocks: 0, gemCount: 0, hasBomb: false, hasLightning: false };
        }

        const cellsToClear = new Set();
        let gemCount = 0;
        let hasBomb = false;
        let hasLightning = false;

        // 1. 完成行・列のセルを登録
        completedRows.forEach(r => {
            for (let c = 0; c < BOARD_SIZE; c++) {
                cellsToClear.add(`${r},${c}`);
            }
        });
        completedCols.forEach(c => {
            for (let r = 0; r < BOARD_SIZE; r++) {
                cellsToClear.add(`${r},${c}`);
            }
        });

        // 2. 消去セルに含まれる特殊ギミックの二次波及効果を計算
        const queue = Array.from(cellsToClear);
        const processed = new Set();

        while (queue.length > 0) {
            const key = queue.shift();
            if (processed.has(key)) continue;
            processed.add(key);

            const [r, c] = key.split(',').map(Number);
            const cell = this.grid[r][c];

            if (cell && cell.special) {
                if (cell.special === 'gem') {
                    gemCount++;
                } else if (cell.special === 'bomb') {
                    hasBomb = true;
                    // 周囲3x3を追加
                    for (let dr = -1; dr <= 1; dr++) {
                        for (let dc = -1; dc <= 1; dc++) {
                            const nr = r + dr;
                            const nc = c + dc;
                            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
                                const nkey = `${nr},${nc}`;
                                if (!processed.has(nkey)) {
                                    cellsToClear.add(nkey);
                                    queue.push(nkey);
                                }
                            }
                        }
                    }
                    if (effectManager) effectManager.createExplosionParticles(c * 60 + 30, r * 60 + 30);
                } else if (cell.special === 'lightning') {
                    hasLightning = true;
                    // 十字（全行・全列）を追加
                    for (let i = 0; i < BOARD_SIZE; i++) {
                        const rKey = `${r},${i}`;
                        const cKey = `${i},${c}`;
                        if (!processed.has(rKey)) { cellsToClear.add(rKey); queue.push(rKey); }
                        if (!processed.has(cKey)) { cellsToClear.add(cKey); queue.push(cKey); }
                    }
                    if (effectManager) effectManager.createLightningParticles(c * 60 + 30, r * 60 + 30);
                }
            }
        }

        // 3. 実際の消去（氷ブロックは耐久1減らす）
        let clearedBlocks = 0;
        cellsToClear.forEach(key => {
            const [r, c] = key.split(',').map(Number);
            const cell = this.grid[r][c];
            if (cell !== null) {
                if (cell.special === 'ice' && cell.iceHp > 1) {
                    cell.iceHp--; // 氷が割れて通常状態へ
                } else {
                    this.grid[r][c] = null;
                    clearedBlocks++;
                }
            }
        });

        // 音効の再生
        if (hasBomb && soundManager) soundManager.playBomb();
        else if (hasLightning && soundManager) soundManager.playLightning();

        return { clearedBlocks, gemCount, hasBomb, hasLightning };
    }

    // 1マスだけ指定して消去（ハンマースキル）
    destroySingleCell(r, c) {
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
            const old = this.grid[r][c];
            this.grid[r][c] = null;
            return old !== null;
        }
        return false;
    }

    // 手札のいずれかのピースが盤面に置けるかチェック（ゲームオーバー判定）
    hasAnyValidMove(pieces) {
        const availablePieces = pieces.filter(p => p !== null);
        if (availablePieces.length === 0) return true; // 手札が空ならセーフ

        for (const p of availablePieces) {
            for (let r = 0; r < BOARD_SIZE; r++) {
                for (let c = 0; c < BOARD_SIZE; c++) {
                    if (this.canPlace(p, r, c)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
}
