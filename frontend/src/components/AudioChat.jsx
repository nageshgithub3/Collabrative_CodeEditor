import React, { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import { Mic, MicOff, PhoneOff, Users, Volume2 } from 'lucide-react';
import './AudioChat.css';

const AudioChat = ({ roomId, username, provider, isOpen, onClose }) => {
    const [stream, setStream] = useState(null);
    const [onlinePeers, setOnlinePeers] = useState([]); // Array of { name, peerId }
    const peerRef = useRef(null);
    const streamRef = useRef(null);
    const callsRef = useRef({}); // peerId -> call object

    useEffect(() => {
        if (!isOpen || !provider) return;

        // 1. Initialize PeerJS with a unique ID for this room/user
        // We sanitize the username to prevent PeerJS ID conflicts
        const safeName = username.replace(/[^a-zA-Z0-9]/g, '_');
        const myPeerId = `codesync-${roomId}-${safeName}-${Math.floor(Math.random() * 10000)}`;
        
        const peer = new Peer(myPeerId, {
            host: '0.peerjs.com',
            secure: true,
            port: 443,
            debug: 1
        });

        peerRef.current = peer;

        peer.on('open', (id) => {
            console.log('Voice Peer ID:', id);
        });

        // 2. Handle incoming calls
        peer.on('call', (call) => {
            console.log('Incoming voice call from:', call.peer);
            
            // Auto-answer if we have a stream, or answer with empty stream just to listen
            call.answer(streamRef.current || new MediaStream());
            
            call.on('stream', (remoteStream) => {
                playRemoteStream(call.peer, remoteStream);
            });

            callsRef.current[call.peer] = call;
        });

        // 3. Listen for Yjs awareness updates to discover other voice peers
        const handleAwareness = () => {
            const states = provider.awareness.getStates();
            const voicePeers = [];
            
            states.forEach((state, clientID) => {
                if (state.user && state.user.voicePeerId && state.user.name !== username) {
                    voicePeers.push({
                        name: state.user.name,
                        peerId: state.user.voicePeerId
                    });
                }
            });
            
            setOnlinePeers(voicePeers);
            
            // If we have an active stream, call any peer we don't already have a call with
            if (streamRef.current) {
                voicePeers.forEach(peerInfo => {
                    if (!callsRef.current[peerInfo.peerId]) {
                        console.log('Calling peer:', peerInfo.name);
                        const call = peer.call(peerInfo.peerId, streamRef.current);
                        
                        call.on('stream', (remoteStream) => {
                            playRemoteStream(peerInfo.peerId, remoteStream);
                        });
                        
                        callsRef.current[peerInfo.peerId] = call;
                    }
                });
            }
        };

        provider.awareness.on('change', handleAwareness);
        handleAwareness();

        return () => {
            provider.awareness.off('change', handleAwareness);
            peer.destroy();
            Object.values(callsRef.current).forEach(call => call.close());
            callsRef.current = {};
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, [isOpen, roomId, username, provider]);

    const playRemoteStream = (peerId, remoteStream) => {
        // Find or create audio element for this peer
        let audio = document.getElementById(`audio-${peerId}`);
        if (!audio) {
            audio = document.createElement('audio');
            audio.id = `audio-${peerId}`;
            audio.autoplay = true;
            document.body.appendChild(audio);
        }
        audio.srcObject = remoteStream;
    };

    const startAudio = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            setStream(mediaStream);
            streamRef.current = mediaStream;

            // Broadcast our peerId via Awareness so others can call us
            if (provider && peerRef.current) {
                const localState = provider.awareness.getLocalState();
                provider.awareness.setLocalStateField('user', {
                    ...localState.user,
                    voicePeerId: peerRef.current.id
                });
            }

            // Immediately call existing peers
            onlinePeers.forEach(peerInfo => {
                if (!callsRef.current[peerInfo.peerId]) {
                    const call = peerRef.current.call(peerInfo.peerId, mediaStream);
                    call.on('stream', (remoteStream) => {
                        playRemoteStream(peerInfo.peerId, remoteStream);
                    });
                    callsRef.current[peerInfo.peerId] = call;
                }
            });
        } catch (err) {
            console.error('Failed to get local stream', err);
            alert('Could not access microphone. Please check permissions.');
        }
    };

    const stopAudio = () => {
        if (stream) {
            stream.getTracks().forEach(t => t.stop());
            setStream(null);
            streamRef.current = null;
        }

        // Close all outgoing calls
        Object.values(callsRef.current).forEach(call => call.close());
        callsRef.current = {};

        // Remove our voicePeerId from Awareness
        if (provider) {
            const localState = provider.awareness.getLocalState();
            const updatedUser = { ...localState.user };
            delete updatedUser.voicePeerId;
            provider.awareness.setLocalStateField('user', updatedUser);
        }
    };

    return (
        <div className={`audio-chat-panel glass-card ${isOpen ? 'open' : ''}`}>
            <div className="audio-header">
                <div className="title-group">
                    <Volume2 size={18} className="icon-pulse" />
                    <h3>Voice Channel</h3>
                </div>
                <button className="btn-close" onClick={onClose}>×</button>
            </div>
            
            <div className="audio-content">
                {!stream ? (
                    <div className="audio-setup">
                        <div className="illustration-mic">
                            <Mic size={40} />
                        </div>
                        <h4>Connect with your team</h4>
                        <p>Join the voice channel to code and talk simultaneously.</p>
                        <button className="btn-primary-glow" onClick={startAudio}>
                            <Mic size={16} />
                            Join Voice
                        </button>
                    </div>
                ) : (
                    <div className="audio-active">
                        <div className="pulse-container">
                            <div className="pulse-ring"></div>
                            <div className="pulse-ring"></div>
                            <div className="user-avatar-active">
                                {username.charAt(0).toUpperCase()}
                            </div>
                        </div>
                        
                        <div className="status-badge-voice">
                            <span className="dot-live"></span>
                            LIVE
                        </div>

                        <div className="participant-list">
                            <span className="list-title">In Channel ({onlinePeers.length + 1})</span>
                            <div className="peer-chip me">
                                <span className="peer-name">{username} (You)</span>
                            </div>
                            {onlinePeers.map(p => (
                                <div key={p.peerId} className="peer-chip">
                                    <span className="peer-name">{p.name}</span>
                                    <Volume2 size={12} className="peer-volume" />
                                </div>
                            ))}
                        </div>

                        <button className="btn-danger-glow" onClick={stopAudio}>
                            <PhoneOff size={16} />
                            Leave Voice
                        </button>
                    </div>
                )}
            </div>
            
            <div className="audio-footer">
                <p>Peer-to-peer encrypted audio powered by PeerJS</p>
            </div>
        </div>
    );
};

export default AudioChat;
