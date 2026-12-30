use super::*;
extern "C" {
    fn draw(kind: i32, x: f32, y: f32, z: f32, w: f32, h: f32, d: f32, color: i32);
}
fn add(k: i32, x: f32, y: f32, z: f32, w: f32, h: f32, d: f32, c: i32) {
    unsafe { draw(k, x, y, z, w, h, d, c) }
}
const WHITE: i32 = 0xfff3d9;
const COPPER: i32 = 0x377b78;
const GOLD: i32 = 0xffba39;
const ROUTE: [[f32; 3]; 12] = [
    [0., 36., 217.],
    [0., 36., 64.],
    [-54., 46., -98.],
    [-197., 54., -185.],
    [-365., 55., -136.],
    [-421., 47., 26.],
    [-347., 44., 196.],
    [-211., 41., 345.],
    [-65., 36., 494.],
    [125., 36., 514.],
    [219., 43., 384.],
    [217., 56., 205.],
];
#[no_mangle]
pub extern "C" fn restart(mode: i32) {
    core_init(0., 36., 360., PI, mode)
}
#[no_mangle]
pub extern "C" fn recover() {
    unsafe {
        let i = S.next_ring as usize;
        if S.mode != 0 || i >= ROUTE.len() {
            return;
        }
        let [x, y, z] = ROUTE[i];
        let p = if i == 0 {
            [0., 36., 360.]
        } else {
            ROUTE[i - 1]
        };
        S.yaw = (x - p[0]).atan2(z - p[2]);
        S.x = x - S.yaw.sin() * 86.;
        S.z = z - S.yaw.cos() * 86.;
        S.y = y;
        S.pitch = 0.;
        S.bank = 0.;
        S.time += 4.;
    }
}
#[no_mangle]
pub extern "C" fn harbor() {
    core_clear_world();
    let mut seed = 173u32;
    let mut rand = || {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed >> 8) as f32 / 16777216.
    };
    for [x, y, z] in ROUTE {
        core_add_ring(x, y, z);
        add(5, x, y, z, 0., 0., 0., 0);
    }
    for pair in ROUTE.windows(2) {
        let [a, b] = [pair[0], pair[1]];
        for t in [0.33, 0.66] {
            let [x, y, z] = std::array::from_fn(|i| a[i] + (b[i] - a[i]) * t);
            core_add_gem(x, y, z);
            add(6, x, y, z, 0., 0., 0., 0);
        }
    }
    for (x, z, w, d) in [
        (0., -525., 1840., 1060.),
        (-485., 205., 730., 410.),
        (462., 133., 670., 267.),
        (-620., 475., 330., 200.),
    ] {
        add(0, x, 0., z, w, 5., d, 0x927c72);
        add(0, x, 2.6, z, w, 0.4, d, 0xc0ad9c);
    }
    for i in -17..18 {
        for j in -17..10 {
            let x = i as f32 * 46.;
            let z = j as f32 * 46. - 24.;
            if j > 0 && !(i <= -4 && j < 10 || i >= 4 && j < 6)
                || (x - 92.).abs() < 68. && z > -180.
                || j == 0 && i == 0
            {
                continue;
            }
            let h = 12. + rand() * 16.;
            let w = 30. + rand() * 10.;
            let c = [0xffd18c, 0xec9e7a, 0xffe6be, 0xb4caca, 0xe7be96, 0xd78b68]
                [(rand() * 6.) as usize];
            add(4, x, h / 2. + 2., z, w, h, 34., c);
            add(0, x, h + 2., z, w + 1., 1.4, 35., WHITE);
            add(
                3,
                x,
                h + 5.,
                z,
                w + 1.,
                6.,
                35.,
                if rand() < 0.25 { 0x9b5140 } else { 0x445464 },
            );
            core_add_building(x, z, w / 2., 17., h + 8.);
            if x.abs() < 450. && z.abs() < 450. {
                add(0, x + 9., h + 7., z, 3., 5., 3., 0x844946);
                for n in 0..3 {
                    let tx = x - 21.;
                    let tz = z + n as f32 * 11. - 12.;
                    add(0, tx, 5., tz, 1., 6., 1., 0x503a40);
                    add(
                        1,
                        tx,
                        9.,
                        tz,
                        8.,
                        9. + rand() * 6.,
                        8.,
                        if rand() > 0.5 { 0x557752 } else { 0x839449 },
                    );
                }
            }
        }
    }
    // Tuomiokirkko ja Senaatintorin portaat
    let x = 92.;
    let z = -100.;
    for i in 0..15 {
        let t = i as f32;
        add(0, x, 3. + t * 0.8, z + 13. - t, 80., 1., 82., 0xe9dacc);
    }
    for (w, d) in [(70., 37.), (37., 70.)] {
        add(0, x, 29., z, w, 29., d, WHITE);
        add(0, x, 44., z, w + 2., 3., d + 2., WHITE);
        add(3, x, 49., z, w, 8., d, COPPER);
    }
    for i in -3..=3 {
        add(2, x + i as f32 * 5., 29., z + 37., 3., 29., 3., WHITE);
    }
    add(3, x, 49., z + 36., 40., 9., 10., WHITE);
    for (dx, dz, s, y) in [
        (0., 0., 1., 50.),
        (-23., 22., 0.46, 43.),
        (23., 22., 0.46, 43.),
        (-23., -22., 0.46, 43.),
        (23., -22., 0.46, 43.),
    ] {
        for (k, b, w, h, c) in [
            (2, 9., 30., 20., WHITE),
            (2, 19., 33., 2., WHITE),
            (1, 21., 32., 32., COPPER),
            (2, 39., 6., 10., WHITE),
            (1, 44., 8., 8., COPPER),
            (0, 51., 1., 10., GOLD),
        ] {
            add(k, x + dx, y + b * s, z + dz, w * s, h * s, w * s, c);
        }
    }
    core_add_building(x, z, 36., 36., 50.);
    core_add_collider(x, z, 17., 105.);
    // Kauppatori
    for i in -8..9 {
        if i == 0 {
            continue;
        }
        let a = i as f32 * 13.;
        add(0, a, 4., 1., 10., 4., 8., WHITE);
        add(3, a, 7., 1., 12., 4., 10., 0xff6824);
    }
    for i in 0..6 {
        let x = if i % 2 == 0 { -98. } else { 105. };
        let z = 65. + (i / 2) as f32 * 96.;
        add(0, x, 1., z, 19., 6., 62., 0x20435c);
        add(0, x, 5., z, 18., 4., 61., WHITE);
        add(4, x, 10., z, 15., 7., 43., WHITE);
        add(0, x, 14., z, 16., 1., 46., WHITE);
        add(2, x, 18., z, 4., 8., 4., 0xbc4435);
        core_add_building(x, z, 10., 31., 20.);
    }
    core_add_building(148., 154., 34., 5., 70.);
    restart(0);
}

#[no_mangle]
pub extern "C" fn resume_free() {
    unsafe {
        if S.mode == 1 {
            S.y = (S.y + 9.).min(MAX_ALT);
            S.pitch = 0.1;
            S.bank = 0.;
        }
    }
}
