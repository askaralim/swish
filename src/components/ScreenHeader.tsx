import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';

interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  insetsTop: number;
  rightElement?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  insetsTop,
  rightElement,
}) => (
  <View style={[styles.header, { paddingTop: insetsTop + 6 }]}>
    <View style={styles.titleBlock}>
      <Image source={require('../../assets/brand/swish.png')} accessibilityLabel={title ? undefined : '唰数据'}
        style={title ? styles.logo : styles.homeLogo} />
      {title && <Text style={styles.title}>{title}</Text>}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
    backgroundColor: COLORS.header,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  titleBlock: {
    minHeight: 44,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  homeLogo: { width: 40, height: 40, borderRadius: 9 },
  logo: {
    width: 28,
    height: 28,
  },
  title: {
    color: COLORS.textMain,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  right: {
    marginLeft: 12,
  },
});
