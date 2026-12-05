/**
 * Required controller object for Mixxx.
 *
 * Connected by the functionprefix attribute in the midi.xml file.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
var DnSc2000 = {};


const SWITCH_ON = 0x01;
const VALUE_ON = 0X40;
// const VALUE_OFF = 0X00;
const ENCODER_LEFT = 0X7F;
const ENCODER_RIGHT = 0X00;
const LED_ON = 0x4A;
const LED_OFF = 0x4B;
const LED_FLASH = 0x4C;
const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTINUOUS_CONTROL = 0xB0;

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*      Central object that describes the controller hardware       *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.Hardware = function (midiChannel, groupNumber, fxMapping) {
    this.midiChannel = midiChannel;
    this.groupNumber = groupNumber;
    this.fxMapping = fxMapping;

    this.controlList = {};
    this.ledList = {};

    const NOTE_ON = 0x90;
    const NOTE_OFF = 0x80;
    const CONTROL_CHANGE= 0xB0;
    const PITCH_STATUS = 0xE0;

    this.getGroupNumber = function () {
        return this.groupNumber;
    };

    this.getNoteOn = function () {
        return NOTE_ON + this.midiChannel;
    };

    this.getNoteOff = function () {
        return NOTE_OFF + this.midiChannel;
    };

    this.getControlChange = function () {
        return CONTROL_CHANGE + this.midiChannel;
    };

    this.getPitchStatus = function () {
        return PITCH_STATUS + this.midiChannel;
    };

    this.getControl = function (controlName, index) {
        if ("number" === typeof index) {
            return this.controlList[controlName][index];
        }
        return this.controlList[controlName];
    };

    this.getFxUnitNumber = function (index) {
        return this.fxMapping[index];
    };

    this.getLed = function (ledName, index) {
        if ("number" === typeof index) {
            return this.ledList[ledName][index];
        }
        return this.ledList[ledName];
    }
};

/**
 * Hardware information.
 *
 * All controls and leds except the fx section.
 */
DnSc2000.DeckHardware = function (midiChannel, groupNumber, fxMapping) {
    this.prototype = DnSc2000.Hardware;
    this.prototype.call(this, midiChannel, groupNumber, fxMapping);
    this.controlList = {
        // selectors
        'fxUnitSelector': 0x58,
        'deckChg': 0x03,
        // loop
        'loopIn': 0x37,
        'loopOut': 0x39,
        'minus': 0x69,
        'plus': 0x6A,
        'autoLoop': 0x1D,
        'filterTurn': 0x5D,
        'filterClick': 0x68,
        // hot-cues
        'hotCue1': 0x17,
        'hotCue2': 0x18,
        'hotCue3': 0x19,
        'hotCue4': 0x20,
        'hotCue5': 0x21,
        'hotCue6': 0x22,
        'hotCue7': 0x23,
        'hotCue8': 0x24,
        'hotCueSelect': 0x1A,
        // transport
        'backward': 0x11,
        'forward': 0x10,
        'cue': 0x42,
        'play': 0x43,
        'jogwheel': 0x51,
        // fx
        'fx': [0x56, 0x57],
        // settings
        'keyLock': 0x06,
        'sync': 0x6B,
        // pitch
        'pitchBendDown': 0x0D,
        'pitchBendUp': 0x0C,
        'pitch': 0x5F,
    };

    this.ledList = {
        'fx': [0x5A, 0x5B],
        'keyLock': 0x08,
        'sync': 0x09,
        'hotCue1': 0x11,
        'hotCue2': 0x13,
        'hotCue3': 0x15,
        'hotCue4': 0x17,
        'hotCue5': 0x19,
        'hotCue6': 0x1B,
        'hotCue7': 0x1D,
        'hotCue8': 0x20,
        'loopIn': 0x24,
        'loopOut': 0x40,
        'autoLoop': 0x2B,
        'cue': 0x26,
        'play': 0x27,
    }
};

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*      Hardware layout — Element objects (AGENTS.md section 3)     *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Base of the hardware layout: the shared Element class (standard
 * section 3). One Element per control number and 1-based MIDI channel,
 * computing the per-signal-class status words once. Verbatim the
 * VCI-400 class, so the Element contract stays identical across all
 * mappings.
 */
DnSc2000.midiMapBase = function () {
    this.Element = function (midiChannel, controlNumber) {
        let midiIncrement = midiChannel - 1;
        this.controlNumber = controlNumber;
        this.noteOn = NOTE_ON + midiIncrement;
        this.noteOff = NOTE_OFF + midiIncrement;
        this.continuesControl = CONTINUOUS_CONTROL + midiIncrement;
    };
};

/**
 * Controller base of the DN-SC2000 maps: the per-side plan, held
 * exactly once; plan only, the concrete maps below own the Element
 * tables.
 *
 * Channel conventions all agree on the human 1-based numbers: the
 * midiChannel setting stores the human channel number (like its option
 * labels), and the Element class counts 1-based (the status-byte low
 * nibble plus one), so the blue side reads the setting directly and
 * the red side is one channel up.
 */
DnSc2000.midiMapBaseDN = function (instance) {
    this.prototype = DnSc2000.midiMapBase;
    this.prototype.call(this);

    const CHANNEL_BLUE = parseInt(engine.getSetting("midiChannel"));
    const CHANNEL_RED = CHANNEL_BLUE + 1;
    const MIDI_CHANNELS = {
        'A': CHANNEL_BLUE,
        'B': CHANNEL_RED,
    };
    const DECK_SETTINGS = {
        'A': "blueDeck",
        'B': "redDeck",
    };

    this.channel = MIDI_CHANNELS[instance];
    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(DECK_SETTINGS[instance]));
    };
};

/**
 * The per-side deck map: the deck section of one control side, the
 * shift entry included like the VCI's midiMapDecks.
 */
DnSc2000.midiMapDecks = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    this.input = {
        'shift': new this.Element(this.channel, 0x60),
    };
};

/**
 * The per-side library map: the library section of one control side.
 */
DnSc2000.midiMapLibrary = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    this.input = {
        'browse': new this.Element(this.channel, 0x64),
        'previous': new this.Element(this.channel, 0x30),
        'browseTurn': new this.Element(this.channel, 0x54),
        'browseClick': new this.Element(this.channel, 0x28),
        'next': new this.Element(this.channel, 0x29),
        'duplicate': new this.Element(this.channel, 0x65),
    };
};

/**
 * The per-side fx unit 1 map: the fx section of one control side,
 * unit number via getGroupNumber().
 */
DnSc2000.midiMapFX1 = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    const FX_UNIT_SETTINGS = {
        'A': "blueDeckFx1",
        'B': "redDeckFx1",
    };

    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(FX_UNIT_SETTINGS[instance]));
    };

    this.input = {
        'dryWetTurn': new this.Element(this.channel, 0x55),
        'param1Turn': new this.Element(this.channel, 0x56),
        'param2Turn': new this.Element(this.channel, 0x57),
        'param3Turn': new this.Element(this.channel, 0x58),
        'dryWetClick': new this.Element(this.channel, 0x15),
        'param1Click': new this.Element(this.channel, 0x12),
        'param2Click': new this.Element(this.channel, 0x13),
        'param3Click': new this.Element(this.channel, 0x14),
    };

    this.output = {
        'dryWet': 0x5C,
        'param1': 0x5D,
        'param2': 0x5E,
        'param3': 0x5F,
    };
};

/**
 * The per-side fx unit 2 map: the fx section of one control side,
 * unit number via getGroupNumber().
 */
DnSc2000.midiMapFX2 = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    const FX_UNIT_SETTINGS = {
        'A': "blueDeckFx2",
        'B': "redDeckFx2",
    };

    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(FX_UNIT_SETTINGS[instance]));
    };

    this.input = {
        'dryWetTurn': new this.Element(this.channel, 0x59),
        'param1Turn': new this.Element(this.channel, 0x5A),
        'param2Turn': new this.Element(this.channel, 0x5B),
        'param3Turn': new this.Element(this.channel, 0x5C),
        'dryWetClick': new this.Element(this.channel, 0x55),
        'param1Click': new this.Element(this.channel, 0x52),
        'param2Click': new this.Element(this.channel, 0x53),
        'param3Click': new this.Element(this.channel, 0x54),
    };

    this.output = {
        'dryWet': 0x60,
        'param1': 0x61,
        'param2': 0x62,
        'param3': 0x63,
    };
};

/**
 * The only place map instances are built (standard section 3):
 * constructs each instance on first request and caches it, so every
 * consumer of a channel plan receives the same instance. A MIDI map
 * is the controller's passive message table; the mapping itself
 * lives in the components.
 */
DnSc2000.factory = {
    getMidiMap: function(type, instance){
        if (typeof(this.midiMapStorage) === 'undefined') {
            this.midiMapStorage = [];
        }
        if (typeof(instance) !== 'undefined') {
            return this.getMidiMapForInstance(type, instance);
        }
        if (typeof(this.midiMapStorage[type]) === 'undefined') {
            this.midiMapStorage[type] = new DnSc2000[type];
        }
        return this.midiMapStorage[type];
    },
    getMidiMapForInstance: function (type, instance) {
        if (typeof(this.midiMapStorage[type]) === 'undefined') {
            this.midiMapStorage[type] = [];
        }
        if (typeof(this.midiMapStorage[type][instance]) === 'undefined') {
            this.midiMapStorage[type][instance] = new DnSc2000[type](instance);
        }
        return this.midiMapStorage[type][instance];
    }
};

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                Required  Mixxx javascript methods                *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Required Mixxx init function.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
DnSc2000.init = function () {
    /* The midiChannel setting stores the human 1-based channel number
     * (MIDI convention, matching its option labels); the legacy hardware
     * constructors below count 0-based status offsets. */
    let midiChannelDeckA = parseInt(engine.getSetting("midiChannel")) - 1;
    let fxDeckA = [engine.getSetting("blueDeckFx1"), engine.getSetting("blueDeckFx2")];
    let hardwareDeckA = new DnSc2000.DeckHardware(midiChannelDeckA, parseInt(engine.getSetting("blueDeck")), fxDeckA);

    let midiChannelDeckB = midiChannelDeckA + 1;
    let fxDeckB = [engine.getSetting("redDeckFx1"), engine.getSetting("redDeckFx2")];
    let hardwareDeckB = new DnSc2000.DeckHardware(midiChannelDeckB, parseInt(engine.getSetting("redDeck")), fxDeckB);

    this.globalA = new DnSc2000.Global(this.factory.getMidiMap('midiMapDecks', 'A'));
    this.globalB = new DnSc2000.Global(this.factory.getMidiMap('midiMapDecks', 'B'));

    this.libraryA = new DnSc2000.Library(this.factory.getMidiMap('midiMapLibrary', 'A'));
    this.libraryB = new DnSc2000.Library(this.factory.getMidiMap('midiMapLibrary', 'B'));

    this.deckA = new DnSc2000.Deck(hardwareDeckA);
    this.deckB = new DnSc2000.Deck(hardwareDeckB);

    this.fxA = new DnSc2000.FX();
    this.fxA.fxUnit1 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX1', 'A'));
    this.fxA.fxUnit2 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX2', 'A'));

    this.fxB = new DnSc2000.FX();
    this.fxB.fxUnit1 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX1', 'B'));
    this.fxB.fxUnit2 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX2', 'B'));

    this.globalA.shiftButton.registerComponent(this.libraryA);
    this.globalB.shiftButton.registerComponent(this.libraryB);
    this.globalB.shiftButton.registerComponent(this.deckA);
    this.globalB.shiftButton.registerComponent(this.deckB);
    this.globalB.shiftButton.registerComponent(this.fxA);
    this.globalB.shiftButton.registerComponent(this.fxB);
};

/**
 * Required Mixxx shutdown function.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
DnSc2000.shutdown = function () {
    this.libraryA.shutdown();
    this.libraryB.shutdown();
    this.deckA.shutdown();
    this.deckB.shutdown();
    this.fxA.shutdown();
    this.fxB.shutdown();
};

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*  Components JS implementation for a Global and Master container  *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.EffectUnit = function(midiMap) {
    const INPUT = midiMap.input;
    const OUTPUT = midiMap.output;
    const UNIT_NUMBER = midiMap.getGroupNumber();
    const STEP_SIZE = 0.05

    this.dryWet = new components.Encoder({
        midiIn: [INPUT.dryWetTurn.continuesControl, INPUT.dryWetTurn.controlNumber],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT) {
                this.inSetParameter(this.inGetParameter() + STEP_SIZE);
            } else if (value === ENCODER_LEFT) {
                this.inSetParameter(this.inGetParameter() - STEP_SIZE);
            }
        },
        unshift: function () {
            this.inKey = "mix";
        },
        shift: function () {
            this.inKey = "chain_preset_selector";
        },
    });

    this.dryWetClick = new components.Button({
        midiIn: [[INPUT.dryWetClick.noteOn, INPUT.dryWetClick.controlNumber], [INPUT.dryWetClick.noteOff, INPUT.dryWetClick.controlNumber]],
        midiOut: [INPUT.dryWetTurn.continuesControl, LED_ON],
        type: components.Button.prototype.types.toggle,
        unshift: function () {
            this.inKey = "group_[Headphone]_enable";
            this.outKey = "group_[Headphone]_enable";
        },
        shift: function () {
            this.inKey = "mix_mode";
            this.outKey = "mix_mode";
        },
        led: OUTPUT.dryWet,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    for (let i = 1; i <= 3; i++) {
        this['param' + i + 'Turn']= new components.Encoder({
            midiIn: [INPUT['param' + i + 'Turn'].continuesControl, INPUT['param' + i + 'Turn'].controlNumber],
            inKey: 'meta',
            input: function (channel, control, value) {
                if (value === ENCODER_RIGHT) {
                    this.inSetParameter(this.inGetParameter() + STEP_SIZE);
                } else if (value === ENCODER_LEFT) {
                    this.inSetParameter(this.inGetParameter() - STEP_SIZE);
                }
            },
            group: `[EffectRack1_EffectUnit${UNIT_NUMBER}_Effect${i}]`,
            unshift: function () {
                this.inKey = "meta";
            },
            shift: function () {
                this.inKey = "effect_selector";
            },
        });

        this['param' + i + 'Click'] = new components.Button({
            midiIn: [[INPUT['param' + i + 'Click'].noteOn, INPUT['param' + i + 'Click'].controlNumber], [INPUT['param' + i + 'Click'].noteOff, INPUT['param' + i + 'Click'].controlNumber]],
            midiOut: [INPUT['param' + i + 'Turn'].continuesControl, LED_ON],
            inKey: 'enabled',
            outKey: 'enabled',
            group: `[EffectRack1_EffectUnit${UNIT_NUMBER}_Effect${i}]`,
            type: components.Button.prototype.types.toggle,
            led: OUTPUT['param' + i],
            outValueScale: DnSc2000.replacements.ledOutValueScale,
        });
    }

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[EffectRack1_EffectUnit" + UNIT_NUMBER + "]";
        }
    });

};
DnSc2000.EffectUnit.prototype = new components.ComponentContainer();

/**
 * FX section container: layout structure only; the per-unit EffectUnit
 * children are constructed at init and assigned here.
 */
DnSc2000.FX = function () {};
DnSc2000.FX.prototype = new components.ComponentContainer();

DnSc2000.Global = function(midiMap) {

    const INPUT = midiMap.input;

    this.shiftButton = new DnSc2000.ShiftButton({
        midiIn: [[INPUT.shift.noteOn, INPUT.shift.controlNumber], [INPUT.shift.noteOff, INPUT.shift.controlNumber]],
    });

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[Global]";
        }
    });

};
DnSc2000.Global.prototype = new components.ComponentContainer();


/**
 * Constructor for the library group controls in mixxx.
 */
DnSc2000.Library = function(midiMap) {
    const INPUT = midiMap.input;

    this.browseButton = new components.Button({
        midiIn: [INPUT.browse.noteOn, INPUT.browse.controlNumber],
        inKey: 'clear_search',
    });

    this.focusBackward = new components.Button({
        midiIn: [INPUT.previous.noteOn, INPUT.previous.controlNumber],
        inKey: 'MoveFocusBackward',
    });

    this.browseTurn = new components.Encoder({
        midiIn: [INPUT.browseTurn.continuesControl, INPUT.browseTurn.controlNumber],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT) {
                this.inSetParameter(1);
            } else if (value === ENCODER_LEFT) {
                this.inSetParameter(- 1);
            }
        },
        unshift: function() {
            this.inKey = "MoveVertical";
        },
        shift: function() {
            this.inKey = "MoveHorizontal";
        }
    });

    this.browseClick = new components.Button({
        midiIn: [INPUT.browseClick.noteOn, INPUT.browseClick.controlNumber],
        unshift: function() {
            this.inKey = "GoToItem";
        },
        shift: function() {
            this.inKey = "sort_focused_column";
        },
        input: function (channel, control, value, status, _group) {
            let originalInKey = this.inKey;
            if (originalInKey !== "GoToItem") {
                components.Button.prototype.input.call(this, channel, control, value, status, _group);
                return;
            }

            let focus = engine.getParameter("[Library]", 'focused_widget');
            if (focus === 3) {
                // Make sure the track is loaded in the matching deck and not on the other deck.
                this.inKey = "LoadSelectedTrack";
                this.group = `[Channel${midiMap.getGroupNumber()}]`
            } else {
                this.inKey = originalInKey;
                this.group = "[Library]";
            }
            components.Button.prototype.input.call(this, channel, control, value, status, _group);
        },
    });

    this.focusForward = new components.Button({
        midiIn: [INPUT.next.noteOn, INPUT.next.controlNumber],
        inKey: 'MoveFocusForward',
    });

    this.duplicate = new components.Button({
        midiIn: [[INPUT.duplicate.noteOn, INPUT.duplicate.controlNumber], [INPUT.duplicate.noteOff, INPUT.duplicate.controlNumber]],
        inKey: 'CloneFromDeck',
        group: `[Channel${midiMap.getGroupNumber()}]`,
        inValueScale: function (value) {
            if (value === 1) {
                return 2;
            }
           return 1
        },
    });

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[Library]";
        }
    });
};
DnSc2000.Library.prototype = new components.ComponentContainer();


////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*            Components JS implementations for Deck's              *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Constructor for the deck functionality.
 */
DnSc2000.Deck = function (hardware) {
    components.Deck.call(this, hardware.getGroupNumber());
    const NOTE_ON = hardware.getNoteOn();
    const NOTE_OFF = hardware.getNoteOff();
    const CONTROL_CHANGE = hardware.getControlChange();
    const JOGWHEEL_CENTER = 0X40

    for (let i = 0; i < 2; i++){
        this["fxOn" + i] = new components.Button({
            midiIn: [[NOTE_ON, hardware.getControl('fx', i)], [NOTE_OFF, hardware.getControl('fx', i)]],
            inKey: "group_[Channel" + hardware.getGroupNumber() + "]_enable",
            outKey: "group_[Channel" + hardware.getGroupNumber() + "]_enable",
            midiOut: [CONTROL_CHANGE, LED_ON],
            led: hardware.getLed('fx', i),
            outValueScale: DnSc2000.replacements.ledOutValueScale,
            type: components.Button.prototype.types.toggle,
            group: "[EffectRack1_EffectUnit" + hardware.getFxUnitNumber(i) + "]",
        });
    }

    this.syncButton = new components.SyncButton({
        midiIn: [[NOTE_ON, hardware.getControl('sync')], [NOTE_OFF, hardware.getControl('sync')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        led: hardware.getLed('sync'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.keyLock = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('keyLock')], [NOTE_OFF, hardware.getControl('keyLock')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        unshift: function() {
            this.inKey = 'keylock';
            this.outKey = 'keylock';
            this.connectMidiOut();
            this.trigger();
        },
        shift: function() {
            this.inKey = 'quantize';
            this.outKey = 'quantize';
            this.connectMidiOut();
            this.trigger();
        },
        led: hardware.getLed('keyLock'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
        type: components.Button.prototype.types.toggle,
    });

    this.pitchBendDown = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('pitchBendDown')], [NOTE_OFF, hardware.getControl('pitchBendDown')]],
        unshift: function() {
            this.inKey = "rate_temp_down";
        },
        shift: function() {
            this.inKey = "rate_temp_down_small";
        }
    });
    this.pitchBendUp = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('pitchBendUp')], [NOTE_OFF, hardware.getControl('pitchBendUp')]],
        unshift: function() {
            this.inKey = "rate_temp_up";
        },
        shift: function() {
            this.inKey = "rate_temp_up_small";
        }
    });

    this.size = new components.Encoder({
        midiIn: [hardware.getControlChange(), hardware.getControl('filterTurn')],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT) {
                this.inSetParameter(this.inGetParameter() * 2);
            } else if (value === ENCODER_LEFT) {
                this.inSetParameter(this.inGetParameter() / 2);
            }
        },
        unshift: function() {
            this.inKey = "beatloop_size";
        },
        shift: function() {
            this.inKey = "beatjump_size";
        }
    });

    this.anchor = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('filterClick')], [NOTE_OFF, hardware.getControl('filterClick')]],
        unshift: function() {
            this.inKey = "loop_anchor";
            this.type = components.Button.prototype.types.toggle;
        },
        shift: function() {
            this.inKey = "beats_translate_curpos";
            this.type = components.Button.prototype.types.push;
        },

    });

    this.loopIn = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('loopIn')], [NOTE_OFF, hardware.getControl('loopIn')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        unshift: function() {
            this.inKey = "loop_in";
        },
        shift: function() {
            this.inKey = "loop_in_goto";
        },
        led: hardware.getLed('loopIn'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.loopOut = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('loopOut')], [NOTE_OFF, hardware.getControl('loopOut')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        unshift: function() {
            this.inKey = "loop_out";
        },
        shift: function() {
            this.inKey = "loop_out_goto";
        },
        led: hardware.getLed('loopOut'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.beatJumpBackward = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('minus')], [NOTE_OFF, hardware.getControl('minus')]],
        inKey: "beatjump_backward",
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.loopActivate = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('autoLoop')], [NOTE_OFF, hardware.getControl('autoLoop')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        outKey: "loop_enabled",
        unshift: function() {
            this.inKey = "beatloop_activate";
        },
        shift: function() {
            this.inKey = "reloop_toggle";
        },
        led: hardware.getLed('autoLoop'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.beatJumpForward = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('plus')], [NOTE_OFF, hardware.getControl('plus')]],
        inKey: "beatjump_forward",
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    for (let i =1; i <= 8; i++) {
        this['hotCue' + i] = new components.HotcueButton({
            midiIn: [[NOTE_ON, hardware.getControl('hotCue' + i)], [NOTE_OFF, hardware.getControl('hotCue' + i)]],
            midiOut: [CONTROL_CHANGE, LED_ON],
            number: i,
            led: hardware.getLed('hotCue' + i),
            outValueScale: DnSc2000.replacements.ledOutValueScale,
        });
    }

    this.jogWheel = new components.JogWheelBasic({
        deck: hardware.getGroupNumber(),
        wheelResolution: 2200,
        alpha: 1/8,
        group: "[Channel" + hardware.getGroupNumber() + "]",
        midiIn: {'wheel': [hardware.getControlChange(), hardware.getControl('jogwheel')], 'touch': [[hardware.getNoteOn(), hardware.getControl('jogwheel')], [hardware.getNoteOff(), hardware.getControl('jogwheel')]]},
        inValueScale: function (value) {
            let factor = 0.2;
            if (engine.isScratching(this.deck)) {
                factor = 1;
            }
            return (value - JOGWHEEL_CENTER) * factor;
        },
    });

    this.pitchFader = new components.Pot({
        midiIn: {'msb': [hardware.getPitchStatus(), hardware.getControl('pitch')], 'lsb': [hardware.getPitchStatus(), hardware.getControl('pitch')]},
        inKey: 'rate',
    });

    this.backward = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('backward')], [NOTE_OFF, hardware.getControl('backward')]],
        unshift: function() {
            this.inKey = 'back';
        },
        shift: function() {
            this.inKey = 'beat_distance'; // just a readout key to prevent action because the shift state is dedicated to hardware vinyl select.
        }
    });
    this.forward = new components.Button({
        midiIn: [[NOTE_ON, hardware.getControl('forward')], [NOTE_OFF, hardware.getControl('forward')]],
        unshift: function() {
            this.inKey = 'fwd';
        },
        shift: function() {
            this.inKey = 'beat_distance'; // just a readout key to prevent action because the shift state is dedicated to hardware bend select.
        }
    });

    this.cueButton = new components.CueButton({
        midiIn: [[NOTE_ON, hardware.getControl('cue')], [NOTE_OFF, hardware.getControl('cue')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        led: hardware.getLed('cue'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.playButton = new components.PlayButton({
        midiIn: [[NOTE_ON, hardware.getControl('play')], [NOTE_OFF, hardware.getControl('play')]],
        midiOut: [CONTROL_CHANGE, LED_ON],
        led: hardware.getLed('play'),
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    // Connect all components of this deck to the same control group.
    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = this.currentDeck;
        }
    });
};
DnSc2000.Deck.prototype = new components.Deck([]);

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                  Components replacements                         *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.replacements = {

    /**
     * Custom out value scale for buttons to light up leds.
     *
     * In contrast to other controllers the midiSendShortMsg works slightly different.
     * sendShortMsg(status, byte1, byte2)
     * - byte1 is the LED status value (on or off)
     * - byte2 is the number for the LED to light up
     * Therefore:
     * this.midiOut[0][1] is set to that on or of value.
     * this.led is the return value for this function
     */
    ledOutValueScale: function (value) {
        if (
            !('led' in this)
            || typeof this.midiOut !== 'object'
            || typeof this.midiOut[0] === 'undefined'
        ) {
            return components.Button.prototype.outValueScale.call(this, value);
        }
        if (value === 1) {
            this.midiOut[0][1] = LED_ON;
        } else {
            this.midiOut[0][1] = LED_OFF;
        }
        return this.led;
    },
}

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                      Custom components                           *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Shift Button
 *
 * Observer Subject where every component or collection of components
 * (component container) can subscribe to. This observer subject
 * notifies its subscribers by calling the shift and unshift methods.
 *
 * At initialisation create an object e.g.
 * MyController.shiftButton = new DnSc2000.ShiftButton();
 *
 * Then register a separate component like a button or a
 * component container with multiple components, like a deck.
 * MyController.shiftButton->registerComponentContainer(MyController.Deck)
 *
 * @param options array
 * Midi components options array, see midi-components-0.0.js
 */
DnSc2000.ShiftButton = (function() {

    let componentCollection = [];
    function ShiftButton(options) {
        components.Button.call(this, options);

        this.registerComponent = function (component) {
            if (component instanceof components.Component || component instanceof components.ComponentContainer) {
                componentCollection.push(component);
            }
        };

        this.input = function (channel, control, value) {
            this.action = 'unshift';
            if (value === VALUE_ON) {
                this.action = 'shift';
            }
            notifySubscribers(this.action, componentCollection);
        };
    }

    function notifySubscribers(action, subscribers) {
        subscribers.forEach(function (component) {
            component[action]();
        });
    }

    ShiftButton.prototype = Object.create(components.Button.prototype);
    return ShiftButton;
}());
