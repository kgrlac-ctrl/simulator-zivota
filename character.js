// The rig faces +Z. Position its root at floor level; all movement below is local.
window.createRiggedResident = async function createRiggedResident(app, {name, model, motion, scale = 1, createPose}) {
    const container = new Promise((resolve, reject) => {
        app.assets.loadFromUrl(model, "container", (error, asset) => {
            if (error) reject(new Error("Učitavanje cimera nije uspjelo. " + error));
            else resolve(asset.resource);
        });
    });
    const motionData = createPose ? null : fetch(motion).then(response => {
        if (!response.ok) throw new Error("Nije moguće učitati animaciju cimera.");
        return response.json();
    });
    const [modelResource, motionDataSet] = await Promise.all([container, motionData]);
    const root = new pc.Entity(name);
    const pivot = new pc.Entity("Držanje");
    const actor = modelResource.instantiateRenderEntity({castShadows: false, receiveShadows: true});
    if (scale !== 1) actor.setLocalScale(actor.getLocalScale().clone().mulScalar(scale));
    root.addChild(pivot);
    pivot.addChild(actor);

    if (createPose) return { root, ...createPose(actor, scale) };

    const quat = values => new pc.Quat(values[0], values[1], values[2], values[3]);
    const rotations = Object.entries(motionDataSet.rotations).map(([name, values]) => {
        const bone = actor.findByName(name);
        const frames = values.map(quat);
        // Blend opposite strides to give the standing pose relaxed shoulders.
        // Retain the straight support legs of the bind pose while standing.
        const idle = /Leg|Foot|Toe|Hips/.test(name) ? bone.getLocalRotation().clone() :
            new pc.Quat().slerp(frames[6], frames[18], 0.5);
        return {bone, frames, idle};
    });
    // Let the relaxed upper arms hang closer to the ribs. The two shoulder
    // bones have mirrored joint frames, so convert from model-space roll.
    for (const {bone, idle} of rotations) {
        if (bone.name !== "LeftArm" && bone.name !== "RightArm") continue;
        const shoulder = bone.parent.getRotation().clone();
        const roll = new pc.Quat().setFromEulerAngles(0, 0, bone.name === "LeftArm" ? -8 : 8);
        const localRoll = shoulder.clone().invert().mul(roll).mul(shoulder);
        idle.copy(localRoll.mul(idle));
    }
    const hips = actor.findByName("Hips");
    const neck = actor.findByName("neck");
    const spine = actor.findByName("Spine02");
    const head = actor.findByName("Head");
    const skin = actor.findComponents("render").flatMap(render=>render.meshInstances)
        .find(mesh=>mesh.skinInstance)?.skinInstance.skin;
    const headBind = skin?.inverseBindPose[skin.boneNames.indexOf("Head")];
    const headTransform = headBind && head ? new pc.Mat4() : null;
    const restHips = hips.getLocalPosition().clone();
    const walkPosition = new pc.Vec3();
    const posePosition = new pc.Vec3();
    const walkRotation = new pc.Quat();
    const poseRotation = new pc.Quat();
    const offsetRotation = new pc.Quat();
    const feetOffset = motionDataSet.hips.map(p => new pc.Vec3(p[0], p[1], p[2]));
    let phase = 0, elapsed = 0, weight = 0, headTurn = 0;
    function addRotation(bone, pitch, yaw, roll) {
        offsetRotation.setFromEulerAngles(pitch, yaw, roll);
        poseRotation.mul2(offsetRotation, bone.getLocalRotation());
        bone.setLocalRotation(poseRotation);
    }

    function animate(dt, {walking = false, speed = 0.9, lookYaw = 0, reaction = 0, reactionKind = '', reactionSide = 1} = {}) {
        dt = Math.min(0.1, Math.max(0, dt));
        elapsed += dt;
        const smoothing = 1 - Math.exp(-dt * 9);
        weight += ((walking ? 1 : 0) - weight) * smoothing;
        headTurn += (Math.max(-53, Math.min(53, lookYaw)) - headTurn) * smoothing;
        phase = (phase + dt * Math.max(0.33, Math.min(1.7, speed / 1.15))) % 1;
        const frame = phase * motionDataSet.fps;
        const from = Math.floor(frame), to = from + 1, t = frame - from;
        for (const {bone, frames, idle} of rotations) {
            walkRotation.slerp(frames[from], frames[to], t);
            poseRotation.slerp(idle, walkRotation, weight);
            bone.setLocalRotation(poseRotation);
        }
        walkPosition.lerp(feetOffset[from], feetOffset[to], t);
        posePosition.lerp(restHips, walkPosition, weight);
        const breath = Math.sin(elapsed * 1.62);
        posePosition.x += Math.sin(elapsed * 0.63) * 0.42 * (1 - weight);
        hips.setLocalPosition(posePosition);
        const flinch = Math.max(0, Math.min(1, reaction));
        const punched = reactionKind === 'udarac';
        const recoil = punched ? flinch ** 2 : flinch ** 3;
        const glare = punched ? 0 : (1 - recoil) * flinch;
        addRotation(spine, (punched ? -13 : -6) * recoil + 0.6 * breath + 8 * glare,
            headTurn * .13 + reactionSide * 7 * recoil, -reactionSide * 5 * recoil);
        addRotation(neck, 1.1 * breath - (punched ? 16 : 9) * recoil + 12 * glare,
            headTurn * .86 + reactionSide * (punched ? 29 : 23) * recoil,
            -reactionSide * (punched ? 13 : 7) * recoil);
        pivot.setLocalPosition(reactionSide * .02 * recoil, 0, (punched ? -.095 : -.035) * recoil);
    }
    animate(0);
    return {root, animate, headMatrix:headTransform&&(()=>headTransform.mul2(head.getWorldTransform(),headBind))};
};
