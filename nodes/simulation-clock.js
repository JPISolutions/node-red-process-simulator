/**
 * Simulation Clock Node
 * Generates periodic tick messages to drive the simulation
 */

module.exports = function(RED) {
    function SimulationClockNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.rate = parseInt(config.rate) || 1; // Hz (1-10)
        node.enabled = config.enabled !== false; // Default to enabled
        
        // Timer reference
        node.timer = null;
        
        // Calculate interval in milliseconds
        const interval = 1000 / node.rate;
        
        // Start the clock if enabled
        if (node.enabled) {
            startClock();
        }
        
        function startClock() {
            if (node.timer) {
                clearInterval(node.timer);
            }
            
            node.timer = setInterval(() => {
                // Send tick message
                const tickMsg = {
                    topic: 'tick',
                    payload: {
                        timestamp: Date.now(),
                        rate: node.rate
                    }
                };
                
                node.send(tickMsg);
                
                // Update status
                node.status({
                    fill: 'green',
                    shape: 'dot',
                    text: `Running ${node.rate} Hz`
                });
            }, interval);
            
            node.status({
                fill: 'green',
                shape: 'dot',
                text: `Running ${node.rate} Hz`
            });
        }
        
        function stopClock() {
            if (node.timer) {
                clearInterval(node.timer);
                node.timer = null;
            }
            
            node.status({
                fill: 'grey',
                shape: 'ring',
                text: 'Stopped'
            });
        }
        
        // Handle input messages for control
        node.on('input', function(msg) {
            if (msg.topic === 'control') {
                if (msg.payload === 'start' || msg.payload === true) {
                    node.enabled = true;
                    startClock();
                } else if (msg.payload === 'stop' || msg.payload === false) {
                    node.enabled = false;
                    stopClock();
                } else if (msg.payload === 'toggle') {
                    node.enabled = !node.enabled;
                    if (node.enabled) {
                        startClock();
                    } else {
                        stopClock();
                    }
                }
            }
        });
        
        // Cleanup on close
        node.on('close', function() {
            stopClock();
        });
    }
    
    RED.nodes.registerType('simulation-clock', SimulationClockNode);
};
