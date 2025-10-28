/**
 * Flow Transmitter (FT) Node
 * Extracts flow rate readings from state messages for PLC/SCADA integration
 */

module.exports = function(RED) {
    function FlowTransmitterNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'FT';
        node.rangeMin = parseFloat(config.rangeMin) || 0; // bbl/d
        node.rangeMax = parseFloat(config.rangeMax) || 500; // bbl/d
        node.outputScaling = config.outputScaling || 'percent'; // percent or raw
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload && msg.payload.flowRate !== undefined) {
                const flowRate = msg.payload.flowRate;
                
                // Scale the flow rate value
                let scaledValue;
                if (node.outputScaling === 'percent') {
                    // Scale to 0-100% based on range
                    scaledValue = ((flowRate - node.rangeMin) / (node.rangeMax - node.rangeMin)) * 100;
                    scaledValue = Math.max(0, Math.min(100, scaledValue)); // Clamp to 0-100
                } else {
                    // Raw value
                    scaledValue = flowRate;
                }
                
                // Create output message for Modbus/OPC-UA
                const outputMsg = {
                    topic: 'measurement',
                    payload: {
                        tag: node.tag,
                        value: flowRate,
                        scaled: scaledValue,
                        unit: 'bbl/d',
                        timestamp: msg.payload.timestamp || Date.now(),
                        type: 'flow'
                    }
                };
                
                node.send(outputMsg);
                
                // Update node status
                const outOfRange = flowRate < node.rangeMin || flowRate > node.rangeMax;
                node.status({
                    fill: outOfRange ? 'yellow' : 'green',
                    shape: 'dot',
                    text: `${flowRate.toFixed(1)} bbl/d (${scaledValue.toFixed(1)}%)`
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
    
    RED.nodes.registerType('flow-transmitter', FlowTransmitterNode);
};
