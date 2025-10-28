# Node-RED Process Simulator

A Node-RED package for simulating oil and gas process systems. Test PLC/RTU programs against simulated fluid processes without physical equipment.

## Features

- **Simulation Clock**: Time-based simulation driver (1-10 Hz)
- **Fluid Source**: Generate fluid with configurable pressure, flow, and temperature
- **Pipe**: Fluid transport with pressure drop calculations
- **Valve**: Flow control with adjustable position (0-100%)
- **Destination**: Fluid sink with backpressure and volume tracking
- **Message-Passing Architecture**: Clean data flow between components
- **Real-Time Status**: Visual feedback on node states
- **Simple Physics**: KISS principle - basic models that work

## Installation

### Via Node-RED Palette Manager (Recommended)

1. Open Node-RED in your browser
2. Click the menu (☰) → Manage Palette
3. Go to the Install tab
4. Search for `node-red-contrib-process-simulator`
5. Click Install

### Via npm

```bash
cd ~/.node-red
npm install node-red-contrib-process-simulator
```

### Via Git (Development)

```bash
cd ~/.node-red
git clone https://github.com/jpi-solutions/node-red-contrib-process-simulator.git
cd node-red-contrib-process-simulator
npm install
npm link
cd ~/.node-red
npm link node-red-contrib-process-simulator
```

After installation, restart Node-RED.

## Quick Start

### 1. Basic Flow

Create your first simulation in 3 steps:

1. **Add a Simulation Clock**
   - Drag from the palette (Process Simulator category)
   - Configure rate: 1 Hz
   - Enable: checked

2. **Add a Fluid Source**
   - Tag: "Well-1"
   - Flow Rate: 100 bbl/d
   - Pressure: 1500 PSI
   - Temperature: 120 °F

3. **Add a Destination**
   - Tag: "Pipeline-1"
   - Backpressure: 100 PSI
   - Type: Pipeline

4. **Wire them together**: Clock → Source → Destination

5. **Deploy** and watch the status indicators update!

### 2. Import Example Flow

1. Copy the contents of `examples/simple-well.json`
2. In Node-RED: Menu → Import → Clipboard
3. Paste and click Import
4. Deploy

## Node Reference

### Simulation Clock

Generates periodic tick messages to drive the simulation.

**Configuration:**
- Rate: 1-10 Hz (updates per second)
- Enabled: Start automatically on deploy

**Outputs:**
```javascript
{
  topic: "tick",
  payload: {
    timestamp: 1698508800000,
    rate: 1
  }
}
```

**Control Messages:**
Send to input to control the clock:
```javascript
msg.topic = "control";
msg.payload = "start";  // or "stop" or "toggle"
```

---

### Fluid Source

Generates fluid with defined properties.

**Configuration:**
- Tag: Unique identifier (e.g., "Well-1")
- Flow Rate: Production rate in bbl/d
- Pressure: Wellhead pressure in PSI
- Temperature: Fluid temperature in °F

**Inputs:**
- Tick messages from Simulation Clock

**Outputs:**
```javascript
{
  topic: "state",
  payload: {
    timestamp: 1698508800000,
    pressure: 1500,
    flowRate: 100,
    temperature: 120,
    sourceId: "node-id",
    sourceTag: "Well-1"
  }
}
```

---

### Destination

Accepts fluid and tracks total volume received.

**Configuration:**
- Tag: Unique identifier (e.g., "Pipeline-1")
- Backpressure: Downstream pressure in PSI
- Type: Pipeline, Flare, Sales, or Storage

**Inputs:**
- State messages from upstream components

**Outputs:**
```javascript
{
  topic: "acceptance",
  payload: {
    accepted: true,
    backpressure: 100,
    totalVolume: 45.5,  // accumulated barrels
    destinationTag: "Pipeline-1"
  }
}
```

## Message Flow Architecture

```
┌──────────────────┐
│ Simulation Clock │ (1-10 Hz ticker)
└────────┬─────────┘
         │ tick msg
         ▼
   ┌──────────┐
   │  Source  │
   └────┬─────┘
        │ state msg
        ▼
   ┌─────────┐
   │  Dest   │
   └────┬────┘
        │ acceptance msg
        ▼
   [Debug/Dashboard]
```

## Integration with Modbus/OPC-UA

The simulator is designed to work with existing Node-RED industrial protocol nodes:

### Example: Modbus Integration

```
[Sim Clock] → [Source] → [Destination]
                            ↓
                    [Modbus Write Node]
                            ↓
                    [Your PLC/RTU]
```

Install Modbus nodes:
```bash
npm install node-red-contrib-modbus
```

Then connect the Destination output to a Modbus Write node to send simulated values to your PLC.

## Development Roadmap

### Phase 1: Core Nodes (Current - MVP)
- ✅ Simulation Clock
- ✅ Fluid Source
- ✅ Destination
- ✅ Basic example flow

### Phase 2: Process Components (Completed)
- ✅ Pipe (with pressure drop)
- ✅ Valve (with position control)
- [ ] Vessel (with level accumulation)
- [ ] Instrumentation nodes (PT, FT, LT)

### Phase 3: Advanced Features
- [ ] Multi-phase fluids (oil, water, gas)
- [ ] More complex physics models
- [ ] Pump with VFD control
- [ ] Additional example flows

### Pipe

Simulates fluid transport with pressure drop.

**Configuration:**
- Tag: Unique identifier (e.g., "Pipe-1")
- Diameter: Pipe diameter in inches
- Length: Pipe length in feet
- Roughness: Surface roughness coefficient (0.0018 = steel)

**Physics:**
Uses simplified Darcy-Weisbach equation to calculate pressure drop based on flow rate, pipe geometry, and surface roughness.

---

### Valve

Simulates flow control with adjustable position.

**Configuration:**
- Tag: Unique identifier (e.g., "FV-101")
- Size: Valve size in inches
- Cv: Flow coefficient
- Type: Control (0-100%) or On/Off (binary)
- Initial Position: Starting position 0-100%

**Control:**
Send position commands to adjust valve:
```javascript
msg.topic = "position";
msg.payload = 50;  // 50% open
```

**Status Colors:**
- Green: >90% open
- Yellow: 10-90% open
- Red: <10% open

---

## Project Structure

```
node-red-contrib-process-simulator/
├── package.json
├── README.md
├── nodes/
│   ├── simulation-clock.js & .html
│   ├── fluid-source.js & .html
│   ├── pipe.js & .html
│   ├── valve.js & .html
│   └── destination.js & .html
└── examples/
    ├── simple-well.json
    └── well-with-valve.json
```

## Testing

The package includes example flows for testing:

### Basic Flow Test
1. Import `examples/simple-well.json`
2. Deploy the flow
3. Verify:
   - Clock shows "Running 1 Hz"
   - Source shows "1500 PSI @ 100 bbl/d"
   - Destination shows "Receiving: 100.0 bbl/d @ 1500 PSI"
4. Check debug output for message structure

### Valve Control Test
1. Import `examples/well-with-valve.json`
2. Deploy the flow
3. Observe pressure drop through pipe
4. Click inject nodes to control valve:
   - "Open Valve (100%)" - full flow
   - "Half Open (50%)" - 50% flow
   - "Close Valve (0%)" - no flow
5. Watch node status indicators update with each change

## Troubleshooting

### Nodes don't appear in palette
- Restart Node-RED after installation
- Check `~/.node-red/node_modules` for the package
- Look for errors in Node-RED startup log

### Clock not ticking
- Verify "Enabled" is checked in configuration
- Send control message: `{topic: "control", payload: "start"}`
- Check Node-RED debug log for errors

### No status updates
- Ensure nodes are properly wired
- Check that Clock is running (green dot)
- Verify message topics are correct ("tick", "state")

## Contributing

Contributions welcome! This is an open-source project.

### Development Setup

```bash
git clone https://github.com/jpi-solutions/node-red-contrib-process-simulator.git
cd node-red-contrib-process-simulator
npm install
npm link
cd ~/.node-red
npm link node-red-contrib-process-simulator
```

### Adding New Nodes

1. Create `nodes/your-node.js` (runtime logic)
2. Create `nodes/your-node.html` (configuration UI)
3. Add to `package.json` under `node-red.nodes`
4. Test in Node-RED
5. Submit pull request

## License

Apache-2.0

## Support

- GitHub Issues: Report bugs and request features
- Documentation: See `FUNCTIONAL_SPEC.md` for detailed design
- Examples: Check `examples/` directory

## Credits

Developed by JPI Solutions for the oil and gas automation community.

## Version History

### 0.2.0 (Current - Phase 2)
- Added Pipe node with pressure drop calculations
- Added Valve node with position control
- Enhanced example flow with valve control
- Improved documentation

### 0.1.0
- Initial release (Phase 1 MVP)
- Simulation Clock node
- Fluid Source node
- Destination node
- Basic example flow
- KISS principle: Simple physics, proven architecture
