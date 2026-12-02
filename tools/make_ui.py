#!/usr/bin/env python3
"""Generates WayfinderHUD_RP/ui/hud_screen.json (the HUD corner panels).

How it works: the behavior pack sends the HUD as a TITLE that starts with a
plain-ASCII marker (_wf1_ .. _wf5_, see core/constants.js#HUD_POSITIONS). Each
panel binds the global #hud_title_text_string (the binding the vanilla title
display uses), is visible only while its own marker is in the text, and shows
the text with the marker subtracted. The vanilla title is hidden whenever any
Wayfinder marker is present, so the HUD never appears as a big centred title.
"""
import json, os

OUT = os.path.join(os.path.dirname(__file__), "..", "WayfinderHUD_RP", "ui", "hud_screen.json")

# name: (marker, anchor, offset, text alignment)
PANELS = {
    "wf_panel_top_left": ("_wf1_", "top_left", [2, 2], "left"),
    "wf_panel_top_right": ("_wf2_", "top_right", [-2, 2], "right"),
    "wf_panel_middle_left": ("_wf3_", "left_middle", [2, 0], "left"),
    "wf_panel_middle_right": ("_wf4_", "right_middle", [-2, 0], "right"),
    # top-left, but below the vanilla "show coordinates / days played" readout
    "wf_panel_top_left_low": ("_wf5_", "top_left", [2, 26], "left"),
}

def title_binding(prop):
    return {"binding_name": "#hud_title_text_string", "binding_name_override": prop, "binding_type": "global"}

ui = {"namespace": "hud"}
for name, (marker, anchor, offset, align) in PANELS.items():
    ui[name] = {
        "type": "image",
        "texture": "textures/ui/wayfinder/panel_bg",
        "anchor_from": anchor,
        "anchor_to": anchor,
        "offset": offset,
        "size": ["100%c + 8px", "100%c + 6px"],
        "layer": 40,
        "bindings": [
            title_binding("#wf_raw"),
            {"binding_type": "view", "source_property_name": f"(not ((#wf_raw - '{marker}') = #wf_raw))", "target_property_name": "#visible"},
        ],
        "controls": [{
            "wf_text": {
                "type": "label",
                "anchor_from": "center",
                "anchor_to": "center",
                "size": ["default", "default"],
                "text_alignment": align,
                "color": [1, 1, 1],
                "shadow": True,
                "layer": 41,
                "localize": False,
                "text": "#text",
                "bindings": [
                    title_binding("#wf_raw"),
                    {"binding_type": "view", "source_property_name": f"(#wf_raw - '{marker}')", "target_property_name": "#text"},
                ],
            }
        }],
    }

# Hide the vanilla title + subtitle + background while a Wayfinder marker is
# in the title text. Real titles from the game, commands or other add-ons
# never contain "_wf" and are unaffected.
ui["hud_title_text"] = {
    "bindings": [
        title_binding("#wf_raw"),
        {"binding_type": "view", "source_property_name": "((#wf_raw - '_wf') = #wf_raw)", "target_property_name": "#visible"},
    ]
}

ui["root_panel"] = {
    "modifications": [{
        "array_name": "controls",
        "operation": "insert_back",
        "value": [{f"{n}@hud.{n}": {}} for n in PANELS],
    }]
}

json.dump(ui, open(OUT, "w"), indent=2, ensure_ascii=False)
print("wrote", os.path.normpath(OUT))
