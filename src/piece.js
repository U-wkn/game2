/**
 * ピース（ブロック群）の形状定義とランダム生成
 */

export const COLORS = {
    cyan: '#00f0ff',
    magenta: '#ff007f',
    yellow: '#ffdd00',
    green: '#00ff66',
    orange: '#ff6600',
    purple: '#aa00ff',
    blue: '#2266ff'
};

// ピースの形状マスターパターン
const SHAPES = [
    // 1x1
    { shape: [[1]], name: 'single' },
    
    // 1x2, 2x1
    { shape: [[1, 1]], name: 'h2' },
    { shape: [[1], [1]], name: 'v2' },

    // 1x3, 3x1
    { shape: [[1, 1, 1]], name: 'h3' },
    { shape: [[1], [1], [1]], name: 'v3' },

    // 1x4, 4x1
    { shape: [[1, 1, 1, 1]], name: 'h4' },
    { shape: [[1], [1], [1], [1]], name: 'v4' },

    // 2x2 Square
    { shape: [[1, 1], [1, 1]], name: 'sq2' },

    // 3x3 Square (Big!)
    { shape: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], name: 'sq3' },

    // L-shapes
    { shape: [[1, 0], [1, 1]], name: 'l2_1' },
    { shape: [[0, 1], [1, 1]], name: 'l2_2' },
    { shape: [[1, 1], [1, 0]], name: 'l2_3' },
    { shape: [[1, 1], [0, 1]], name: 'l2_4' },

    // Big L-shapes (3x3)
    { shape: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], name: 'l3_1' },
    { shape: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], name: 'l3_2' },
    { shape: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], name: 'l3_3' },
    { shape: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], name: 'l3_4' },

    // T-shapes
    { shape: [[1, 1, 1], [0, 1, 0]], name: 't1' },
    { shape: [[0, 1, 0], [1, 1, 1]], name: 't2' },

    // Z / S shapes
    { shape: [[1, 1, 0], [0, 1, 1]], name: 'z1' },
    { shape: [[0, 1, 1], [1, 1, 0]], name: 's1' },

    // U-shape
    { shape: [[1, 0, 1], [1, 1, 1]], name: 'u1' }
];

export class Piece {
    constructor(shapeMatrix, colorName) {
        this.shape = shapeMatrix; // 2D array
        this.colorName = colorName;
        this.color = COLORS[colorName] || '#ffffff';
        this.specials = []; // 各マスの特殊属性 2D array (e.g. 'bomb', 'lightning', 'ice', 'gem', null)

        this.initSpecials();
    }

    initSpecials() {
        const rows = this.shape.length;
        const cols = this.shape[0].length;
        this.specials = Array.from({ length: rows }, () => Array(cols).fill(null));

        // 確率で特殊属性ブロックを1マス付与
        const rand = Math.random();
        if (rand < 0.15) { // 15% の確率で特殊ギミック出現
            const filledCoords = [];
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (this.shape[r][c] === 1) {
                        filledCoords.push({ r, c });
                    }
                }
            }

            if (filledCoords.length > 0) {
                const target = filledCoords[Math.floor(Math.random() * filledCoords.length)];
                const typeRand = Math.random();
                if (typeRand < 0.35) {
                    this.specials[target.r][target.c] = 'bomb';
                } else if (typeRand < 0.65) {
                    this.specials[target.r][target.c] = 'lightning';
                } else if (typeRand < 0.85) {
                    this.specials[target.r][target.c] = 'ice';
                } else {
                    this.specials[target.r][target.c] = 'gem';
                }
            }
        }
    }

    rotate() {
        const rows = this.shape.length;
        const cols = this.shape[0].length;
        const newShape = Array.from({ length: cols }, () => Array(rows).fill(0));
        const newSpecials = Array.from({ length: cols }, () => Array(rows).fill(null));

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                newShape[c][rows - 1 - r] = this.shape[r][c];
                newSpecials[c][rows - 1 - r] = this.specials[r][c];
            }
        }

        this.shape = newShape;
        this.specials = newSpecials;
    }

    // 動的ポリオミノ生成（Nマスの任意の連結形状をランダムに作る）
    static generateProceduralShape(blockSizeCount = 4) {
        const gridSize = 7;
        const grid = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
        
        let centerR = 3;
        let centerC = 3;
        grid[centerR][centerC] = 1;

        const blocks = [{ r: centerR, c: centerC }];

        for (let i = 1; i < blockSizeCount; i++) {
            // 現在のブロックの隣接セル候補を収集
            const candidates = [];
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

            blocks.forEach(b => {
                dirs.forEach(([dr, dc]) => {
                    const nr = b.r + dr;
                    const nc = b.c + dc;
                    if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc] === 0) {
                        // 重複を避けて追加
                        if (!candidates.some(c => c.r === nr && c.c === nc)) {
                            candidates.push({ r: nr, c: nc });
                        }
                    }
                });
            });

            if (candidates.length === 0) break;

            // ランダムに1つ選んで配置
            const chosen = candidates[Math.floor(Math.random() * candidates.length)];
            grid[chosen.r][chosen.c] = 1;
            blocks.push(chosen);
        }

        // Bounding Box（最小矩形）を計算してトリミング
        let minR = gridSize, maxR = -1, minC = gridSize, maxC = -1;
        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                if (grid[r][c] === 1) {
                    if (r < minR) minR = r;
                    if (r > maxR) maxR = r;
                    if (c < minC) minC = c;
                    if (c > maxC) maxC = c;
                }
            }
        }

        const trimmed = [];
        for (let r = minR; r <= maxR; r++) {
            const row = [];
            for (let c = minC; c <= maxC; c++) {
                row.push(grid[r][c]);
            }
            trimmed.push(row);
        }

        return trimmed;
    }

    static generateRandom(isFever = false) {
        const colorKeys = Object.keys(COLORS);
        const colorName = colorKeys[Math.floor(Math.random() * colorKeys.length)];

        let shapeMatrix;

        if (isFever && Math.random() < 0.5) {
            // フィーバー中は使いやすい1x1〜2x2など小さめの形が出やすい
            const feverTemplates = [[[1]], [[1, 1]], [[1], [1]], [[1, 1], [1, 1]]];
            shapeMatrix = feverTemplates[Math.floor(Math.random() * feverTemplates.length)];
        } else {
            // 70%の確率で完全手続き型（動的ポリオミノ生成）、30%で定番定義形状
            if (Math.random() < 0.7) {
                // ブロックのサイズ数を1〜5マスの中でランダムに決める（重み付け：3〜5マスが多め）
                const sizeRand = Math.random();
                let blockCount = 4;
                if (sizeRand < 0.1) blockCount = 1;
                else if (sizeRand < 0.25) blockCount = 2;
                else if (sizeRand < 0.5) blockCount = 3;
                else if (sizeRand < 0.85) blockCount = 4;
                else blockCount = 5;

                shapeMatrix = Piece.generateProceduralShape(blockCount);
            } else {
                const template = SHAPES[Math.floor(Math.random() * SHAPES.length)];
                shapeMatrix = template.shape.map(row => [...row]);
            }
        }

        return new Piece(shapeMatrix, colorName);
    }
}

