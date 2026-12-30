//! Lentävä matto Helsinki — pelin ydinlogiikka Rustilla.
//!
//! Tämä moduuli omistaa kaiken pelitilan ja säännöt: lentofysiikan,
//! ohjauksen, törmäykset rakennuksiin ja maamerkkeihin, renkaiden ja
//! jalokivien keräämisen, temput sekä pisteet ja ajanoton.
//! JavaScript/Three.js hoitaa vain renderöinnin, syötteen ja äänet,
//! ja kutsuu tätä ydintä WebAssemblyn kautta joka ruudulla.
//!
//! Maailman koordinaatit: x itään, z etelään, y ylös.
//! Suuntakulma yaw: eteenpäin-vektori on (sin(yaw), ·, cos(yaw)),
//! joten yaw = PI tarkoittaa lentoa pohjoiseen (-z).

use core::f32::consts::PI;

const MAX_BUILDINGS: usize = 4096;
const MAX_COLLIDERS: usize = 256;
const MAX_RINGS: usize = 32;
const MAX_GEMS: usize = 128;

const CRUISE_SPEED: f32 = 47.0;
const BOOST_SPEED: f32 = 90.0;
const MIN_ALT: f32 = 7.0;
const MAX_ALT: f32 = 285.0;
const WORLD_RADIUS: f32 = 1280.0;
const RING_RADIUS: f32 = 19.0;
const GEM_RADIUS: f32 = 11.0;

// Tapahtumaliput, jotka core_step palauttaa JavaScriptille.
pub const EV_RING: i32 = 1;
pub const EV_GEM: i32 = 2;
pub const EV_BUMP: i32 = 4;
pub const EV_FINISHED: i32 = 8;
pub const EV_TRICK_DONE: i32 = 16;
pub const EV_OUT_OF_BOUNDS: i32 = 32;

#[derive(Clone, Copy)]
struct State {
    x: f32,
    y: f32,
    z: f32,
    yaw: f32,
    pitch: f32,
    speed: f32,
    bank: f32,   // kallistus: positiivinen = oikealle kääntyminen
    roll: f32,   // temppupyörähdyksen kulma radiaaneina
    roll_t: f32, // temppua jäljellä sekunteina (0 = ei temppua)
    roll_dir: f32,
    trick_cool: f32, // jäähdytys temppujen välillä
    bump_cool: f32,
    shake: f32, // kameran tärinä 0..1
    score: i32,
    time: f32,
    mode: i32, // 0 = kierros, 1 = vapaa lento
    next_ring: i32,
    rings_done: i32,
    gems_taken: i32,
    last_ring: i32,
    last_gem: i32,
    finished: i32,
}

const fn fresh_state() -> State {
    State {
        x: 0.0,
        y: 72.0,
        z: 520.0,
        yaw: PI,
        pitch: 0.0,
        speed: CRUISE_SPEED,
        bank: 0.0,
        roll: 0.0,
        roll_t: 0.0,
        roll_dir: 1.0,
        trick_cool: 0.0,
        bump_cool: 0.0,
        shake: 0.0,
        score: 0,
        time: 0.0,
        mode: 0,
        next_ring: 0,
        rings_done: 0,
        gems_taken: 0,
        last_ring: -1,
        last_gem: -1,
        finished: 0,
    }
}

static mut S: State = fresh_state();
// Rakennukset: [x, z, puolileveys, puolisyvyys, korkeus]
static mut BUILDINGS: [[f32; 5]; MAX_BUILDINGS] = [[0.0; 5]; MAX_BUILDINGS];
static mut N_BUILDINGS: usize = 0;
// Maamerkkien törmäyssylinterit: [x, z, säde, korkeus]
static mut COLLIDERS: [[f32; 4]; MAX_COLLIDERS] = [[0.0; 4]; MAX_COLLIDERS];
static mut N_COLLIDERS: usize = 0;
// Renkaat kierrosjärjestyksessä: [x, y, z]
static mut RINGS: [[f32; 3]; MAX_RINGS] = [[0.0; 3]; MAX_RINGS];
static mut N_RINGS: usize = 0;
// Jalokivet: [x, y, z, otettu 0/1]
static mut GEMS: [[f32; 4]; MAX_GEMS] = [[0.0; 4]; MAX_GEMS];
static mut N_GEMS: usize = 0;

fn clamp(v: f32, lo: f32, hi: f32) -> f32 {
    if v < lo {
        lo
    } else if v > hi {
        hi
    } else {
        v
    }
}

/// Eksponentiaalinen lähestyminen: arvo liukuu kohti tavoitetta.
fn approach(current: f32, target: f32, rate: f32, dt: f32) -> f32 {
    let t = 1.0 - (-rate * dt).exp();
    current + (target - current) * t
}

// ---------------------------------------------------------------------------
// Maailman rekisteröinti (JavaScript syöttää datan kerran käynnistyksessä)
// ---------------------------------------------------------------------------

#[no_mangle]
pub extern "C" fn core_clear_world() {
    unsafe {
        N_BUILDINGS = 0;
        N_COLLIDERS = 0;
        N_RINGS = 0;
        N_GEMS = 0;
    }
}

#[no_mangle]
pub extern "C" fn core_add_building(x: f32, z: f32, half_w: f32, half_d: f32, h: f32) {
    unsafe {
        if N_BUILDINGS < MAX_BUILDINGS {
            BUILDINGS[N_BUILDINGS] = [x, z, half_w, half_d, h];
            N_BUILDINGS += 1;
        }
    }
}

#[no_mangle]
pub extern "C" fn core_add_collider(x: f32, z: f32, r: f32, h: f32) {
    unsafe {
        if N_COLLIDERS < MAX_COLLIDERS {
            COLLIDERS[N_COLLIDERS] = [x, z, r, h];
            N_COLLIDERS += 1;
        }
    }
}

#[no_mangle]
pub extern "C" fn core_add_ring(x: f32, y: f32, z: f32) {
    unsafe {
        if N_RINGS < MAX_RINGS {
            RINGS[N_RINGS] = [x, y, z];
            N_RINGS += 1;
        }
    }
}

#[no_mangle]
pub extern "C" fn core_add_gem(x: f32, y: f32, z: f32) {
    unsafe {
        if N_GEMS < MAX_GEMS {
            GEMS[N_GEMS] = [x, y, z, 0.0];
            N_GEMS += 1;
        }
    }
}

// ---------------------------------------------------------------------------
// Pelin kulku
// ---------------------------------------------------------------------------

/// Nollaa pelitilan lähtöpaikkaan. mode: 0 = kierros, 1 = vapaa lento.
#[no_mangle]
pub extern "C" fn core_init(x: f32, y: f32, z: f32, yaw: f32, mode: i32) {
    unsafe {
        S = fresh_state();
        S.x = x;
        S.y = y;
        S.z = z;
        S.yaw = yaw;
        S.mode = mode;
        for i in 0..N_GEMS {
            GEMS[i][3] = 0.0;
        }
    }
}

#[no_mangle]
pub extern "C" fn core_set_mode(mode: i32) {
    unsafe {
        S.mode = mode;
        if mode == 1 {
            S.finished = 0;
        }
    }
}

/// Aloita temppupyörähdys, jos jäähdytys on ohi. Palauttaa 1 jos alkoi.
#[no_mangle]
pub extern "C" fn core_trick() -> i32 {
    unsafe {
        if S.roll_t <= 0.0 && S.trick_cool <= 0.0 {
            S.roll_t = 0.85;
            S.roll_dir = -S.roll_dir;
            1
        } else {
            0
        }
    }
}

/// Yksi fysiikka-askel. steer_x: -1 vasen .. 1 oikea,
/// steer_y: -1 alas .. 1 ylös, boost: 0/1.
/// Palauttaa tapahtumaliput (EV_*).
#[no_mangle]
pub extern "C" fn core_step(dt_raw: f32, steer_x: f32, steer_y: f32, boost: i32) -> i32 {
    let dt = clamp(dt_raw, 0.0, 0.05);
    let mut events = 0;
    unsafe {
        let sx = clamp(steer_x, -1.0, 1.0);
        let sy = clamp(steer_y, -1.0, 1.0);

        // --- ohjaus ---
        // Kääntymisnopeus hieman hitaampi kovassa vauhdissa.
        let turn_rate =
            1.12 - 0.25 * ((S.speed - CRUISE_SPEED) / (BOOST_SPEED - CRUISE_SPEED)).clamp(0.0, 1.0);
        S.yaw -= sx * turn_rate * dt;
        if sy.abs() > 0.02 {
            S.pitch = clamp(S.pitch + sy * 1.55 * dt, -0.62, 0.62);
        } else {
            S.pitch = approach(S.pitch, 0.0, 1.1, dt);
        }
        S.bank = approach(S.bank, sx, 5.0, dt);

        // --- nopeus ---
        let target_speed = if boost != 0 {
            BOOST_SPEED
        } else {
            CRUISE_SPEED
        };
        let accel = if boost != 0 { 0.85 } else { 1.4 };
        S.speed = approach(S.speed, target_speed, accel, dt);

        // --- liike ---
        let cp = S.pitch.cos();
        let fx = S.yaw.sin() * cp;
        let fy = S.pitch.sin();
        let fz = S.yaw.cos() * cp;
        S.x += fx * S.speed * dt;
        S.y += fy * S.speed * dt;
        S.z += fz * S.speed * dt;

        if S.y < MIN_ALT {
            S.y = MIN_ALT;
            if S.pitch < 0.0 {
                S.pitch = 0.0;
            }
        }
        if S.y > MAX_ALT {
            S.y = MAX_ALT;
            if S.pitch > 0.0 {
                S.pitch = 0.0;
            }
        }

        // Maailman reuna: työnnä takaisin ja ilmoita.
        let dist_c = (S.x * S.x + S.z * S.z).sqrt();
        if dist_c > WORLD_RADIUS {
            let k = WORLD_RADIUS / dist_c;
            S.x *= k;
            S.z *= k;
            events |= EV_OUT_OF_BOUNDS;
        }

        // --- törmäykset rakennuksiin (AABB) ---
        S.bump_cool -= dt;
        for i in 0..N_BUILDINGS {
            let b = BUILDINGS[i];
            if S.y < b[4] + 3.0
                && (S.x - b[0]).abs() < b[2] + 3.4
                && (S.z - b[1]).abs() < b[3] + 3.4
            {
                S.y = b[4] + 3.0;
                if S.pitch < 0.06 {
                    S.pitch = 0.06;
                }
                if S.bump_cool <= 0.0 {
                    S.speed *= 0.7;
                    S.shake = 0.55;
                    S.bump_cool = 0.9;
                    events |= EV_BUMP;
                }
            }
        }
        // --- törmäykset maamerkkeihin (sylinteri) ---
        for i in 0..N_COLLIDERS {
            let c = COLLIDERS[i];
            let dx = S.x - c[0];
            let dz = S.z - c[1];
            let rr = c[2] + 3.0;
            if S.y < c[3] && dx * dx + dz * dz < rr * rr {
                if S.y > c[3] - 16.0 {
                    // melkein yli: nosta katolle
                    S.y = c[3] + 3.0;
                    if S.pitch < 0.06 {
                        S.pitch = 0.06;
                    }
                } else {
                    // työnnä sivulle ulos sylinteristä
                    let d = (dx * dx + dz * dz).sqrt().max(0.001);
                    S.x = c[0] + dx / d * rr;
                    S.z = c[1] + dz / d * rr;
                }
                if S.bump_cool <= 0.0 {
                    S.speed *= 0.72;
                    S.shake = 0.6;
                    S.bump_cool = 0.9;
                    events |= EV_BUMP;
                }
            }
        }

        // --- temppu ---
        S.trick_cool -= dt;
        if S.roll_t > 0.0 {
            S.roll_t -= dt;
            let progress = 1.0 - (S.roll_t / 0.85).clamp(0.0, 1.0);
            // pehmeä alku ja loppu
            let eased = progress * progress * (3.0 - 2.0 * progress);
            S.roll = S.roll_dir * eased * 2.0 * PI;
            if S.roll_t <= 0.0 {
                S.roll = 0.0;
                S.trick_cool = 2.0;
                S.score += 50;
                events |= EV_TRICK_DONE;
            }
        }

        // --- kello ---
        if S.mode == 0 && S.finished == 0 {
            S.time += dt;
        }

        // --- renkaat (vain kierroksella, järjestyksessä) ---
        if S.mode == 0 && S.finished == 0 && (S.next_ring as usize) < N_RINGS {
            let r = RINGS[S.next_ring as usize];
            let dx = S.x - r[0];
            let dy = S.y - r[1];
            let dz = S.z - r[2];
            if dx * dx + dy * dy + dz * dz < RING_RADIUS * RING_RADIUS {
                S.last_ring = S.next_ring;
                S.next_ring += 1;
                S.rings_done += 1;
                S.score += 500;
                events |= EV_RING;
                if (S.next_ring as usize) >= N_RINGS {
                    S.finished = 1;
                    let bonus = (2400.0 - S.time * 10.0).max(0.0) as i32;
                    S.score += bonus;
                    events |= EV_FINISHED;
                }
            }
        }

        // --- jalokivet ---
        for i in 0..N_GEMS {
            if GEMS[i][3] > 0.5 {
                continue;
            }
            let dx = S.x - GEMS[i][0];
            let dy = S.y - GEMS[i][1];
            let dz = S.z - GEMS[i][2];
            if dx * dx + dy * dy + dz * dz < GEM_RADIUS * GEM_RADIUS {
                GEMS[i][3] = 1.0;
                S.gems_taken += 1;
                S.last_gem = i as i32;
                S.score += 100;
                events |= EV_GEM;
            }
        }

        S.shake = approach(S.shake, 0.0, 3.2, dt);
    }
    events
}

// ---------------------------------------------------------------------------
// Tilan lukeminen JavaScriptille
// ---------------------------------------------------------------------------

#[no_mangle]
pub extern "C" fn core_x() -> f32 {
    unsafe { S.x }
}
#[no_mangle]
pub extern "C" fn core_y() -> f32 {
    unsafe { S.y }
}
#[no_mangle]
pub extern "C" fn core_z() -> f32 {
    unsafe { S.z }
}
#[no_mangle]
pub extern "C" fn core_yaw() -> f32 {
    unsafe { S.yaw }
}
#[no_mangle]
pub extern "C" fn core_pitch() -> f32 {
    unsafe { S.pitch }
}
#[no_mangle]
pub extern "C" fn core_speed() -> f32 {
    unsafe { S.speed }
}
#[no_mangle]
pub extern "C" fn core_bank() -> f32 {
    unsafe { S.bank }
}
#[no_mangle]
pub extern "C" fn core_roll() -> f32 {
    unsafe { S.roll }
}
#[no_mangle]
pub extern "C" fn core_shake() -> f32 {
    unsafe { S.shake }
}
#[no_mangle]
pub extern "C" fn core_time() -> f32 {
    unsafe { S.time }
}
#[no_mangle]
pub extern "C" fn core_score() -> i32 {
    unsafe { S.score }
}
#[no_mangle]
pub extern "C" fn core_rings_done() -> i32 {
    unsafe { S.rings_done }
}
#[no_mangle]
pub extern "C" fn core_next_ring() -> i32 {
    unsafe { S.next_ring }
}
#[no_mangle]
pub extern "C" fn core_gems_taken() -> i32 {
    unsafe { S.gems_taken }
}
#[no_mangle]
pub extern "C" fn core_last_ring() -> i32 {
    unsafe { S.last_ring }
}
#[no_mangle]
pub extern "C" fn core_last_gem() -> i32 {
    unsafe { S.last_gem }
}
#[no_mangle]
pub extern "C" fn core_finished() -> i32 {
    unsafe { S.finished }
}
#[no_mangle]
pub extern "C" fn core_gem_taken(i: i32) -> i32 {
    unsafe {
        if i >= 0 && (i as usize) < N_GEMS && GEMS[i as usize][3] > 0.5 {
            1
        } else {
            0
        }
    }
}
/// Tunniste, jolla JS varmistaa että ydin on tämä Rust-toteutus.
#[no_mangle]
pub extern "C" fn core_magic() -> i32 {
    0x4D415454 // "MATT"
}

mod harbor;
