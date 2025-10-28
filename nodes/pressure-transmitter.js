/**
 * Pressure Transmitter (PT) Node
 * Extracts pressure readings from state messages for PLC/SCADA integration
 */

module.exports = function(RED) {
    function PressureTransmitterNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'PT';
        node.rangeMin = parseFloat(config.rangeMin) || 0; // PSI
        node.rangeMax = parseFloat(config.rangeMax) || 2000; // PSI
        node.outputScaling = config.outputScaling || 'percent'; // percent or raw
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload && msg.payload.pressure !== undefined) {
                const pressure = msg.payload.pressure;
                
                // Scale the pressure value
                let scaledValue;
                if (node.outputScaling === 'percent') {
                    // Scale to 0-100% based on range
                    scaledValue = ((pressure - node.rangeMin) / (node.rangeMax - node.rangeMin)) * 100;
                    scaledValue = Math.max(0, Math.min(100, scaledValue)); // Clamp to 0-100
                } else {
                    // Raw value
                    scaledValue = pressure;
                }
                
                // Create output message for Modbus/OPC-UA
                const outputMsg = {
                    topic: 'measurement',
                    payload: {
                        tag: node.tag,
                        value: pressure,
                        scaled: scaledValue,
                        unit: 'PSI',
                        timestamp: msg.payload.timestamp || Date.now(),
                        type: 'pressure'
                    }
                };
                
                node.send(outputMsg);
                
                // Update node status
                const outOfRange = pressure < node.rangeMin || pressure > node.rangeMax;
                node.status({
                    fill: outOfRange ? 'yellow' : 'green',
                    shape: 'dot',
                    text: `${pressure.toFixed(1)} PSI (${scaledValue.toFixed(1)}%)`
                });
            }
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: 'Waiting for measurement'
        });
        
        // Cleanup on close
        node.on('close', function() {
            node.status({});
        });
    }
    
    RED.nodes.registerType('pressure-transmitter', PressureTransmitterNode);
};
