import math
import numpy as np

def sanitize_for_json(obj):
    """
    Recursively replace NaN / Infinity with None so json.dumps won't choke.
    Also converts numpy types to standard Python types.
    """
    if isinstance(obj, dict):
        return {k: sanitize_for_json(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [sanitize_for_json(v) for v in obj]
    elif isinstance(obj, float):
        if math.isnan(obj) or math.isinf(obj):
            return None
        return obj
    elif isinstance(obj, (np.floating, np.integer)):
        val = obj.item()
        if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
            return None
        return val
    elif isinstance(obj, np.ndarray):
        return sanitize_for_json(obj.tolist())
    elif hasattr(obj, 'to_dict'): # For pandas objects if they sneak in
        return sanitize_for_json(obj.to_dict())
    return obj
