import { t, Trans } from '@lingui/macro';
import { Button, Tooltip } from 'antd';

import logo from 'src/images/logo.svg';
import { type SharedCredentials } from 'src/services/auth';

import { SignInProps, useSignIn } from './hooks';
import s from './SignIn.module.scss';
import { S } from './SignIn.styles';

interface SharedCredentialsProps {
    sharedCredentials: SharedCredentials;
}

function SharedCredentials(props: SharedCredentialsProps) {
    const { sharedCredentials } = props;

    return (
        <S.CredentialsWrapper>
            <S.CredentialsBlock>
                <S.CredentialsList>
                    {sharedCredentials.accountDetails.map((accountDetails) => {
                        return (
                            <S.CredentialsBlock key={accountDetails.login}>
                                <S.CredentialsBlock>
                                    <S.CredentialLabel>{t`Username`}</S.CredentialLabel>
                                    <Tooltip title={t`${accountDetails.accountDescription}`}>
                                        <S.CredentialName>{accountDetails.login}</S.CredentialName>
                                    </Tooltip>
                                </S.CredentialsBlock>
                                {accountDetails.password ? (
                                    <S.CredentialsBlock>
                                        <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                                        <span>{accountDetails.password}</span>
                                    </S.CredentialsBlock>
                                ) : null}
                            </S.CredentialsBlock>
                        );
                    })}
                </S.CredentialsList>
            </S.CredentialsBlock>
            {sharedCredentials.commonPassword ? (
                <S.CredentialsBlock>
                    <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                    <S.CredentialsList>
                        <span>password</span>
                    </S.CredentialsList>
                </S.CredentialsBlock>
            ) : null}
        </S.CredentialsWrapper>
    );
}

export function SignIn(props: SignInProps) {
    const { authorize, authClientConfig } = useSignIn(props);

    return (
        <S.Container>
            <S.Form>
                <div className={s.header}>
                    <S.Text>{t`Welcome to`}</S.Text>
                    <img src={logo} alt="" />
                </div>
                <S.Message>
                    <b>
                        <Trans>{authClientConfig.message}</Trans>
                    </b>
                    {authClientConfig.sharedCredentials ? (
                        <SharedCredentials sharedCredentials={authClientConfig.sharedCredentials} />
                    ) : null}
                </S.Message>
                <Button type="primary" onClick={authorize} size="large">
                    {t`Log in`}
                </Button>
            </S.Form>
        </S.Container>
    );
}
