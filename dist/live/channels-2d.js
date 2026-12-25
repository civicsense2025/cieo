/* Paired 2D vector and 5-channel Container Transform geometry springs built on SpringChannel. */
import { SpringChannel, checkSpringValue } from './spring-channel.js';
const checkVector = (value, name) => {
    checkSpringValue(value.x, name);
    checkSpringValue(value.y, name);
};
const checkRect = (value, name, radius = value.radius) => {
    checkSpringValue(value.x, name);
    checkSpringValue(value.y, name);
    checkSpringValue(value.width, name);
    checkSpringValue(value.height, name);
    if (radius !== undefined)
        checkSpringValue(radius, name);
};
const checkRectVelocity = (value) => {
    if (value.x !== undefined)
        checkSpringValue(value.x, 'velocity');
    if (value.y !== undefined)
        checkSpringValue(value.y, 'velocity');
    if (value.width !== undefined)
        checkSpringValue(value.width, 'velocity');
    if (value.height !== undefined)
        checkSpringValue(value.height, 'velocity');
    if (value.radius !== undefined)
        checkSpringValue(value.radius, 'velocity');
};
export class SpringVector2D {
    constructor(initial, atSeconds, options = {}) {
        this.cx = new SpringChannel(initial.x, atSeconds, options);
        this.cy = new SpringChannel(initial.y, atSeconds, options);
    }
    get target() {
        return { x: this.cx.target, y: this.cy.target };
    }
    sample(atSeconds) {
        const sx = this.cx.sample(atSeconds);
        const sy = this.cy.sample(atSeconds);
        return {
            x: sx.value,
            y: sy.value,
            vx: sx.velocity,
            vy: sy.velocity,
            moving: sx.moving || sy.moving,
        };
    }
    retarget(to, atSeconds, w, zeta) {
        checkVector(to, 'target');
        this.cx.retarget(to.x, atSeconds, w, zeta);
        this.cy.retarget(to.y, atSeconds, w, zeta);
    }
    release(from, velocity, to, atSeconds, w, zeta) {
        checkVector(from, 'from');
        checkVector(velocity, 'velocity');
        checkVector(to, 'target');
        this.cx.release(from.x, velocity.x, to.x, atSeconds, w, zeta);
        this.cy.release(from.y, velocity.y, to.y, atSeconds, w, zeta);
    }
    jump(to, atSeconds) {
        checkVector(to, 'target');
        this.cx.jump(to.x, atSeconds);
        this.cy.jump(to.y, atSeconds);
    }
}
/** Five-channel SpringChannel bundle (x, y, width, height, radius) for interruptible Container Transform. */
export class SpringRect {
    constructor(initial, atSeconds, options = {}) {
        this.cx = new SpringChannel(initial.x, atSeconds, options);
        this.cy = new SpringChannel(initial.y, atSeconds, options);
        this.cw = new SpringChannel(initial.width, atSeconds, options);
        this.ch = new SpringChannel(initial.height, atSeconds, options);
        this.cr = new SpringChannel(initial.radius ?? 0, atSeconds, options);
    }
    get target() {
        return {
            x: this.cx.target,
            y: this.cy.target,
            width: this.cw.target,
            height: this.ch.target,
            radius: this.cr.target,
        };
    }
    sample(atSeconds) {
        const sx = this.cx.sample(atSeconds);
        const sy = this.cy.sample(atSeconds);
        const sw = this.cw.sample(atSeconds);
        const sh = this.ch.sample(atSeconds);
        const sr = this.cr.sample(atSeconds);
        return {
            x: sx.value,
            y: sy.value,
            width: Math.max(0, sw.value),
            height: Math.max(0, sh.value),
            radius: Math.max(0, sr.value),
            moving: sx.moving || sy.moving || sw.moving || sh.moving || sr.moving,
        };
    }
    retarget(to, atSeconds, w, zeta) {
        checkRect(to, 'target');
        this.cx.retarget(to.x, atSeconds, w, zeta);
        this.cy.retarget(to.y, atSeconds, w, zeta);
        this.cw.retarget(to.width, atSeconds, w, zeta);
        this.ch.retarget(to.height, atSeconds, w, zeta);
        if (to.radius !== undefined)
            this.cr.retarget(to.radius, atSeconds, w, zeta);
    }
    release(from, velocity, to, atSeconds, w, zeta) {
        const fromRadius = from.radius ?? this.cr.target;
        const toRadius = to.radius ?? this.cr.target;
        checkRect(from, 'from', fromRadius);
        checkRect(to, 'target', toRadius);
        checkRectVelocity(velocity);
        this.cx.release(from.x, velocity.x ?? 0, to.x, atSeconds, w, zeta);
        this.cy.release(from.y, velocity.y ?? 0, to.y, atSeconds, w, zeta);
        this.cw.release(from.width, velocity.width ?? 0, to.width, atSeconds, w, zeta);
        this.ch.release(from.height, velocity.height ?? 0, to.height, atSeconds, w, zeta);
        this.cr.release(fromRadius, velocity.radius ?? 0, toRadius, atSeconds, w, zeta);
    }
    jump(to, atSeconds) {
        checkRect(to, 'target');
        this.cx.jump(to.x, atSeconds);
        this.cy.jump(to.y, atSeconds);
        this.cw.jump(to.width, atSeconds);
        this.ch.jump(to.height, atSeconds);
        if (to.radius !== undefined)
            this.cr.jump(to.radius, atSeconds);
    }
}
