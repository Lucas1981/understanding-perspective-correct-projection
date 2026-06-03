# Understanding Perspective Correct Projection.

<img width="718" height="703" alt="Screenshot 2026-06-03 at 16 20 09" src="https://github.com/user-attachments/assets/a583e81b-7a3f-4e56-bd35-258f98f91e24" />

So this is to better understand how perspective correct projection works, obtaining the correct z value for a projected point. I've chosen to create a birds-eye view of a scene here on the x, z plane, ignoring y for the moment (just assume y=0 for all the points right here). I used the most simple settings, choosing d=1 and a FOV of 90 degrees so we can just simply perform x_proj = x / z with not too much hussle. The graph just illustrates the projection process, where 0, 0 is the viewpoint and everything is projected on the line where z=1.

So if you know the first and last z values on a projected line and try to interpolate the values back on that projected line to get to the right z value, there will be a distortion in the values. In the app, that shows as the brown arched line above the red line that shows the correct line. Because we applied perspective projection, this arc distortion is baked in. The solution would be to interpolate between 1/z values.

I actually ran an example by hand to at least see it work. Let's pick the point in the middle of the red line. We know this is x=1.5 and z=4.5. So first, we get the projected x, which would be x_proj= 1.5 / 4.5 = 1/3. Okay, we can see that that is indeed in the domain of the green line in between 0.167 and 0.667. So we can work with this.

If we then plug it back into the formula with which to find the perspective correct z value, we'd expect to find back the initial 4.5 we started out with. The z values in the domain are z1 = 6 and z2 = 3. The projected values are x1 = 1/6 and x2 = 2/3. Then we can plug them in the formula, which is:

```
t = (x - x1) / (x2 - x1)
z_inv = 1/z1 + t(1/z2 - 1/z1)
z = 1 / z_inv.
```

So let's see! Let's get t first, which is (1/3 - 1/6) / (2/3 - 1/6) = 1/3. Okay, that's our t.
Then for z_inv we can plug the numbers: 1/6 + 1/3 \* (1/3 - 1/6) = 2/9.
Finally, 1 / (2/9) = 4.5. Which is correct!
