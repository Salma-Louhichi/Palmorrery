# 4. A classroom without a server

**Decision.** A class connects browsers directly over WebRTC. The free PeerJS server only introduces them.

**Why.** Only a small view message is shared, about 200 bytes, 15 times a second. Going direct means no server to pay for or look after, and nothing about a lesson is stored anywhere.

**Cost.** The public PeerJS server has no uptime promise. The teacher's browser sends to every student, so a class is capped at 60. Participants can technically see each other's IP address. Only one person drives at a time: two people steering together would need rules for conflicts, and probably a server of our own.
