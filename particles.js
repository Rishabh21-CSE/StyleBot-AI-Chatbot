class ParticleBackground {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.mouse = { x: -1000, y: -1000 };
        this.gap = 40; // Space between dots
        this.pullRadius = 150;
        this.strength = 0.5;
        
        this.init();
        this.animate();
        
        window.addEventListener('resize', () => this.init());
        window.addEventListener('mousemove', (e) => {
            this.mouse.x = e.clientX;
            this.mouse.y = e.clientY;
        });
    }

    init() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.particles = [];

        const rows = Math.ceil(this.canvas.height / this.gap);
        const cols = Math.ceil(this.canvas.width / this.gap);

        for (let y = 0; y <= rows; y++) {
            for (let x = 0; x <= cols; x++) {
                this.particles.push({
                    baseX: x * this.gap,
                    baseY: y * this.gap,
                    x: x * this.gap,
                    y: y * this.gap,
                    vx: 0,
                    vy: 0
                });
            }
        }
    }

    animate() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const dotColor = document.documentElement.getAttribute('data-theme') === 'light' ? 'rgba(0,0,0,0.1)' : 'rgba(167, 139, 250, 0.15)';
        this.ctx.fillStyle = dotColor;

        for (let p of this.particles) {
            const dx = this.mouse.x - p.x;
            const dy = this.mouse.y - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < this.pullRadius) {
                const angle = Math.atan2(dy, dx);
                const force = (this.pullRadius - dist) / this.pullRadius;
                
                // Pull effect
                p.vx += Math.cos(angle) * force * this.strength;
                p.vy += Math.sin(angle) * force * this.strength;
            }

            // Ease back to base position
            p.vx += (p.baseX - p.x) * 0.05;
            p.vy += (p.baseY - p.y) * 0.05;
            
            // Friction
            p.vx *= 0.9;
            p.vy *= 0.9;
            
            p.x += p.vx;
            p.y += p.vy;

            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2);
            this.ctx.fill();
        }

        requestAnimationFrame(() => this.animate());
    }
}

// Initialize when DOM loaded
document.addEventListener('DOMContentLoaded', () => {
    new ParticleBackground('particleCanvas');
});
