# Node-RED Process Simulator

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

---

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
