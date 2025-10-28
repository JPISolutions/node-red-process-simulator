/**
 * Level Transmitter (LT) Node
 * Extracts level readings from vessel state messages for PLC/SCADA integration
 */

module.exports = function(RED) {
    function LevelTransmitterNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'LT';
        node.rangeMin = parseFloat(config.rangeMin) || 0; // %
        node.rangeMax = parseFloat(config.rangeMax) || 100; // %
        node.outputScaling = config.outputScaling || 'percent'; // percent or raw
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload && msg.payload.level !== undefined) {
                const level = msg.payload.level;
                
                // Scale the level value
                let scaledValue;
                if (node.outputScaling === 'percent') {
                    // Scale to 0-100% based on range
                    scaledValue = ((level - node.rangeMin) / (node.rangeMax - node.rangeMin)) * 100;
                    scaledValue = Math.max(0, Math.min(100, scaledValue)); // Clamp to 0-100
                } else {
                    // Raw value
                    scaledValue = level;
                }
                
                // Create output message for Modbus/OPC-UA
                const outputMsg = {
                    topic: 'measurement',
                    payload: {
                        tag: node.tag,
                        value: level,
                        scaled: scaledValue,
                        unit: '%',
                        timestamp: msg.payload.timestamp || Date.now(),
                        type: 'level',
                        phase: msg.payload.phase || 'unknown'
                    }
                };
                
                node.send(outputMsg);
                
                // Update node status
                const outOfRange = level < node.rangeMin || level > node.rangeMax;
                const statusColor = level > 80 ? 'red' : level > 60 ? 'yellow' : 'green';
                node.status({
                    fill: outOfRange ? 'yellow' : statusColor,
                    shape: 'dot',
                    text: `${level.toFixed(1)}% (${scaledValue.toFixed(1)}%)`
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
    
    RED.nodes.registerType('level-transmitter', LevelTransmitterNode);
};
