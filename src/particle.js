/**
 * エフェクト・パーティクル・フローティングテキスト・カメラシェイク
 */

export class Particle {
    constructor(x, y, color, vx, vy, size, maxLife, shape = 'circle') {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.maxLife = maxLife;
        this.life = maxLife;
        this.shape = shape; // 'circle', 'spark', 'star'
        this.alpha = 1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.95;
        this.vy *= 0.95;
        this.life--;
        this.alpha = Math.max(0, this.life / this.maxLife);
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;

        if (this.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, Math.max(0.1, this.size * this.alpha), 0, Math.PI * 2);
            ctx.fill();
        } else if (this.shape === 'spark') {
            ctx.beginPath();
            ctx.rect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size * 2);
            ctx.fill();
        } else if (this.shape === 'star') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, Math.max(0.1, this.size * 1.5 * this.alpha), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

export class FloatingText {
    constructor(text, x, y, color = '#ffffff', fontSize = 24, maxLife = 40) {
        this.text = text;
        this.x = x;
        this.y = y;
        this.color = color;
        this.fontSize = fontSize;
        this.maxLife = maxLife;
        this.life = maxLife;
    }

    update() {
        this.y -= 1.2;
        this.life--;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.globalAlpha = alpha;
        ctx.font = `bold ${this.fontSize}px 'Outfit', sans-serif`;
        ctx.fillStyle = this.color;
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 8;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

export class EffectManager {
    constructor() {
        this.particles = [];
        this.floatingTexts = [];
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
    }

    addShake(intensity = 8, duration = 15) {
        this.shakeIntensity = intensity;
        this.shakeDuration = duration;
    }

    getShakeOffset() {
        if (this.shakeDuration <= 0) return { x: 0, y: 0 };
        this.shakeDuration--;
        const dx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
        const dy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
        return { x: dx, y: dy };
    }

    createLineClearParticles(x, y, width, height, color) {
        const count = 25;
        for (let i = 0; i < count; i++) {
            const px = x + Math.random() * width;
            const py = y + Math.random() * height;
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 6;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = 3 + Math.random() * 5;
            this.particles.push(new Particle(px, py, color, vx, vy, size, 30 + Math.random() * 15, 'circle'));
        }
    }

    createExplosionParticles(cx, cy, color = '#ff5533') {
        const count = 50;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 3 + Math.random() * 9;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = 4 + Math.random() * 6;
            const particleColor = Math.random() < 0.5 ? color : '#ffcc00';
            this.particles.push(new Particle(cx, cy, particleColor, vx, vy, size, 35 + Math.random() * 20, 'spark'));
        }
    }

    createLightningParticles(cx, cy) {
        const count = 40;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 4 + Math.random() * 10;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            this.particles.push(new Particle(cx, cy, '#00e5ff', vx, vy, 4, 25, 'spark'));
        }
    }

    addText(text, x, y, color = '#ffffff', fontSize = 24) {
        this.floatingTexts.push(new FloatingText(text, x, y, color, fontSize));
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            this.floatingTexts[i].update();
            if (this.floatingTexts[i].life <= 0) {
                this.floatingTexts.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
        this.floatingTexts.forEach(ft => ft.draw(ctx));
    }
}
