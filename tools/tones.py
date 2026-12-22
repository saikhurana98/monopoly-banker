"""Render Banker's original piezo sound set with the Python standard library."""
import math, random, wave, struct
from pathlib import Path

RATE = 32000
DEST = Path(__file__).resolve().parents[1] / "assets"
# Millisecond offset, frequency, gate length, relative level.
sounds = {
    'card': [(0, 1568, 85, .76)],
    'key': [(0, 1175, 31, .44)],
    'link': [(0, 1175, 52, .68), (72, 1568, 100, .78)],
    'receive': [(0, 784, 51, .70), (58, 988, 52, .70), (116, 1175, 52, .71), (174, 1568, 128, .8)],
    'pay': [(0, 1319, 57, .72), (64, 988, 58, .75), (128, 784, 110, .83)],
    'transfer': [(0, 1175, 58, .65), (68, 784, 58, .76), (172, 988, 56, .70), (238, 1568, 109, .77)],
    'go': [(0, 784, 61, .75), (75, 988, 61, .76), (150, 1175, 121, .76), (308, 1568, 65, .8), (397, 1976, 183, .74)],
    'undo': [(0, 988, 50, .71), (73, 784, 50, .74), (148, 988, 75, .72)],
    'error': [(0, 392, 90, .85), (136, 392, 104, .85)],
    'reset': [(0, 1319, 215, .74)],
}

def render(name, notes):
    rng = random.Random(431)
    buf = [0.] * int((max(t+d for t,_,d,_ in notes)+52)*RATE/1000)
    for offset, freq, duration, volume in notes:
        for i in range(int((duration+50)*RATE/1000)):
            t=i/RATE
            phase=math.tau*freq*t
            # A pulse with rounded edges, a faint housing click and a short
            # resonant tail, kept in mono for the phone loudspeaker.
            signal=math.sin(phase)+.22*math.sin(phase*3)+.085*math.sin(phase*5)
            signal+=.085*math.sin(phase*2+.28)
            click=rng.uniform(-.08,.08)*math.exp(-t*550)
            env=min(1,t/.0016)*(.82+.18*math.exp(-t*90))
            env*=math.exp(-max(0,t-duration/1000)*146)
            buf[int(offset*RATE/1000)+i]+=volume*env*(signal+click)*.65
    assert max(map(abs,buf)) < .95
    with wave.open(str(DEST/(name+'.wav')), 'wb') as out:
        out.setparams((1,2,RATE,0,'NONE','none'))
        out.writeframes(struct.pack('<%dh'%len(buf),*(round(x*32767) for x in buf)))

if __name__=='__main__':
    for name, notes in sounds.items():
        render(name,notes)
