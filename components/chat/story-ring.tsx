import { StatusUi } from '@/constants/status-ui';

import { type ReactNode } from 'react';

import { StyleSheet, View } from 'react-native';



type StoryRingProps = {

  children: ReactNode;

  /** Avatar diameter inside the ring */

  size?: number;

  /** Unseen updates — green ring */

  active?: boolean;

  /** Fully viewed — muted gray ring */

  seen?: boolean;

  /** Show a ring at all */

  showRing?: boolean;

  /** Own status row: simple gray circle */

  mine?: boolean;

};



export function StoryRing({

  children,

  size = 52,

  active = false,

  seen = false,

  showRing = true,

  mine = false,

}: StoryRingProps) {

  if (!showRing) {

    return <View style={styles.bare}>{children}</View>;

  }



  const ringColor = mine ? StatusUi.mineRing : active ? StatusUi.unseen : StatusUi.seen;

  const ringWidth = StatusUi.ringWidth;

  const outer = size + ringWidth * 2;



  return (

    <View

      style={[

        styles.ring,

        {

          width: outer,

          height: outer,

          borderRadius: outer / 2,

          borderWidth: ringWidth,

          borderColor: ringColor,

        },

      ]}>

      {children}

    </View>

  );

}



const styles = StyleSheet.create({

  bare: {

    alignItems: 'center',

    justifyContent: 'center',

  },

  ring: {

    alignItems: 'center',

    justifyContent: 'center',

    overflow: 'hidden',

  },

});


