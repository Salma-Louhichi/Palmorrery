# 1. Rules for the built-in gestures, learning for new ones

**Decision.** The five built-in hand shapes are recognised by rules on finger angles and distances. Machine learning is used only for gestures a visitor teaches.

**Why.** The built-in signs differ in ways that are easy to state (which fingers are straight, whether thumb and index touch). Rules need no training data, work for everyone from the first second, and can be explained and tested one by one. On four recorded sessions the learned models reached the same accuracy (92.6 % and 92.4 % against 92.3 % for the rules), so learning would have added a dataset to maintain and nothing else.

**Cost.** Thresholds have to be tuned by hand, and each new built-in sign needs new rules. The sessions come from one person, so accuracy for other hands is not known.
